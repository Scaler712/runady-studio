import { NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import sharp from 'sharp';

// sharp image processing + Supabase upload for up to 50MB files.
export const maxDuration = 120;

const BUCKET_NAME = 'Media';
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB - Supabase free tier limit

// Use service role key for storage uploads to bypass RLS
function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }

  return createSupabaseClient(url, serviceKey);
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body = await request.json();
    const { sourceUrl, fileName, type, tags, campaignId } = body as {
      sourceUrl: string;
      fileName: string;
      type: 'image' | 'video' | 'audio';
      tags?: string[];
      campaignId?: string;
    };

    if (!sourceUrl || !fileName) {
      return NextResponse.json(
        { error: 'sourceUrl and fileName are required' },
        { status: 400 },
      );
    }

    // userId is provided by protectedApi middleware
    const userId = request.userId;

    // Guard: if a campaignId was supplied, verify it belongs to the caller's workspace
    // otherwise we'd let users cross-tag media onto another workspace's campaign.
    if (campaignId) {
      const { data: campaign, error: campaignError } = await request.supabase
        .from('campaigns')
        .select('id, workspace_id')
        .eq('id', campaignId)
        .eq('workspace_id', request.workspaceId)
        .maybeSingle();

      if (campaignError || !campaign) {
        return NextResponse.json(
          { error: 'Campaign not found in this workspace' },
          { status: 404 },
        );
      }
    }

    // Fetch the file from the source URL
    const fileResponse = await fetch(sourceUrl);
    if (!fileResponse.ok) {
      return NextResponse.json(
        { error: `Failed to fetch source file: ${fileResponse.status}` },
        { status: 400 },
      );
    }

    let contentType = fileResponse.headers.get('content-type') || 'application/octet-stream';
    let buffer: Buffer = Buffer.from(await fileResponse.arrayBuffer());

    console.log('[Workflow Export] Fetched file:', {
      contentType,
      bufferSize: buffer.length,
      sourceUrl: sourceUrl.substring(0, 100),
    });

    // Compress images that exceed the max file size
    if (type === 'image' && buffer.length > MAX_FILE_SIZE) {
      console.log('[Workflow Export] Image exceeds max size, compressing...');
      try {
        // Get image metadata
        const metadata = await sharp(buffer).metadata();
        const isLarge = metadata.width && metadata.height &&
                        (metadata.width > 4096 || metadata.height > 4096);

        let sharpInstance = sharp(buffer);

        // Resize if very large (keep under 4K)
        if (isLarge) {
          sharpInstance = sharpInstance.resize(4096, 4096, {
            fit: 'inside',
            withoutEnlargement: true,
          });
        }

        // Convert to JPEG with quality compression
        const compressedBuffer = await sharpInstance
          .jpeg({ quality: 85, mozjpeg: true })
          .toBuffer();
        buffer = Buffer.from(compressedBuffer);

        contentType = 'image/jpeg';
        console.log('[Workflow Export] Compressed image size:', buffer.length);

        // If still too large, compress more aggressively
        if (buffer.length > MAX_FILE_SIZE) {
          const furtherCompressed = await sharp(buffer)
            .jpeg({ quality: 70, mozjpeg: true })
            .toBuffer();
          buffer = Buffer.from(furtherCompressed);
          console.log('[Workflow Export] Further compressed image size:', buffer.length);
        }
      } catch (compressError) {
        console.error('[Workflow Export] Compression failed:', compressError);
        // Continue with original buffer if compression fails
      }
    }

    // Final size check
    if (buffer.length > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large (${Math.round(buffer.length / 1024 / 1024)}MB). Maximum allowed is 50MB.` },
        { status: 400 },
      );
    }

    // Update filename extension if we converted to JPEG
    let finalFileName = fileName;
    if (contentType === 'image/jpeg' && !fileName.toLowerCase().endsWith('.jpg') && !fileName.toLowerCase().endsWith('.jpeg')) {
      finalFileName = fileName.replace(/\.[^/.]+$/, '') + '.jpg';
    }

    const storagePath = `${userId}/${type}/${Date.now()}-${Math.random().toString(36).slice(2)}-${finalFileName}`;

    // Use admin client for storage upload to bypass RLS
    const adminSupabase = getAdminClient();

    const { data, error } = await adminSupabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, buffer, {
        contentType,
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      console.error('[Workflow Export] Storage error:', {
        message: error.message,
        name: error.name,
        storagePath,
        bufferSize: buffer.length,
      });
      return NextResponse.json(
        { error: `Failed to upload to library: ${error.message}` },
        { status: 500 },
      );
    }

    const { data: urlData } = adminSupabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(data.path);

    // Create media library record (use admin client to bypass RLS)
    // Merge provided tags with default 'workflow' tag
    const finalTags = ['workflow', ...(tags || [])];

    const { data: mediaItem, error: dbError } = await adminSupabase
      .from('media')
      .insert({
        user_id: userId,
        workspace_id: request.workspaceId,
        name: finalFileName,
        type,
        file_url: urlData.publicUrl,
        thumbnail_url: type === 'image' ? urlData.publicUrl : null,
        file_size: buffer.length,
        tags: finalTags,
        campaign_id: campaignId || null,
      })
      .select()
      .single();

    if (dbError) {
      console.error('[Workflow Export] DB error:', dbError);
      // File uploaded but DB record failed — still return the URL
      return NextResponse.json({
        success: true,
        url: urlData.publicUrl,
        warning: 'File uploaded but media library record failed',
      });
    }

    console.log('[Workflow Export] Success:', urlData.publicUrl);
    return NextResponse.json({
      success: true,
      url: urlData.publicUrl,
      mediaItem,
    });
  } catch (error) {
    console.error('[Workflow Export] Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
});
