import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@supabase/supabase-js';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';

// Allow longer execution for large uploads
export const maxDuration = 60; // seconds

const BUCKET_NAME = 'Media';

// Use service role key for storage uploads to bypass RLS
function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  return createServerClient(url, serviceKey);
}

async function handlePost(request: AuthenticatedRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';
    console.log('[Workflow Upload] Content-Type:', contentType);

    let buffer: Buffer;
    let mimeType: string;
    let fileName: string;

    if (contentType.includes('multipart/form-data')) {
      // ── FormData upload (preferred — no base64 bloat) ──
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch (parseError) {
        console.error('[Workflow Upload] FormData parse error:', parseError);
        return NextResponse.json(
          { error: `Failed to parse FormData: ${parseError instanceof Error ? parseError.message : 'Unknown error'}` },
          { status: 400 },
        );
      }

      const file = formData.get('file') as File | null;
      fileName = (formData.get('fileName') as string) || 'upload.png';

      console.log('[Workflow Upload] FormData file:', file ? `${file.name} (${file.size} bytes, ${file.type})` : 'null');

      if (!file) {
        return NextResponse.json({ error: 'No file in FormData' }, { status: 400 });
      }

      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
      mimeType = file.type || 'application/octet-stream';

      // Use file.name if fileName wasn't provided separately
      if (file.name) {
        fileName = file.name;
      }

      console.log('[Workflow Upload] Buffer created:', buffer.length, 'bytes');
    } else if (contentType.includes('application/json')) {
      // ── JSON / base64 upload (legacy fallback) ──
      const body = await request.json();
      const { dataUrl, fileName: bodyFileName } = body as {
        dataUrl: string;
        fileName: string;
      };

      if (!dataUrl || !bodyFileName) {
        return NextResponse.json(
          { error: 'dataUrl and fileName are required' },
          { status: 400 },
        );
      }

      fileName = bodyFileName;

      // Parse the data URL: data:image/png;base64,iVBOR...
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json(
          { error: 'Invalid data URL format' },
          { status: 400 },
        );
      }

      mimeType = match[1];
      const base64Data = match[2];
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      return NextResponse.json(
        { error: `Unsupported content type: ${contentType}` },
        { status: 400 },
      );
    }

    // Validate MIME type against whitelist
    const ALLOWED_MIME_TYPES = new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/mp4',
      'audio/webm',
      'application/pdf',
      'text/plain',
      'text/csv',
    ]);

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: `File type not allowed: ${mimeType}. Allowed types: ${[...ALLOWED_MIME_TYPES].join(', ')}` },
        { status: 400 },
      );
    }

    const fileSizeMB = (buffer.length / (1024 * 1024)).toFixed(2);
    console.log('[Workflow Upload] File:', fileName, 'Size:', buffer.length, `(${fileSizeMB} MB)`, 'Type:', mimeType);

    // Reject files larger than 50MB
    if (buffer.length > 50 * 1024 * 1024) {
      return NextResponse.json(
        { error: `File too large (${fileSizeMB}MB, max 50MB)` },
        { status: 413 },
      );
    }

    // Determine extension from MIME type
    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'audio/mpeg': 'mp3',
      'audio/wav': 'wav',
      'audio/x-wav': 'wav',
    };
    const ext = extMap[mimeType] || fileName.split('.').pop() || 'png';
    const storagePath = `workflow-temp/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const supabase = getAdminClient();

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      console.error('[Workflow Upload] Storage error:', error.message, error);
      return NextResponse.json(
        { error: `Storage upload failed: ${error.message}` },
        { status: 500 },
      );
    }

    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(data.path);

    console.log('[Workflow Upload] Success:', urlData.publicUrl);
    return NextResponse.json({ url: urlData.publicUrl });
  } catch (error) {
    console.error('[Workflow Upload] Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = protectedApi(handlePost as any, 'default');
