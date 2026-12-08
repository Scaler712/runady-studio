import { NextResponse } from 'next/server';
import { protectedApi } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';

export const maxDuration = 60;

// Max file size: 10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;

async function handlePost(request: AuthenticatedRequest) {
  try {
    const contentType = request.headers.get('content-type') || '';

    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json(
        { error: 'Expected multipart/form-data' },
        { status: 400 },
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB, max 10MB)` },
        { status: 413 },
      );
    }

    const fileName = file.name || 'unnamed';
    const ext = fileName.split('.').pop()?.toLowerCase() || '';

    let text = '';

    switch (ext) {
      case 'txt':
      case 'md':
      case 'csv': {
        // Plain text files — read directly
        text = await file.text();
        break;
      }

      case 'pdf': {
        // PDF extraction using pdf-parse (if available) or basic approach
        text = await extractPdfText(file);
        break;
      }

      case 'docx': {
        // DOCX extraction
        text = await extractDocxText(file);
        break;
      }

      default:
        // Try reading as text
        try {
          text = await file.text();
        } catch {
          return NextResponse.json(
            { error: `Unsupported file type: ${ext}` },
            { status: 400 },
          );
        }
    }

    // Trim to reasonable size (500K chars max output)
    if (text.length > 500_000) {
      text = text.slice(0, 500_000) + '\n\n[Truncated — original file was larger than 500K characters]';
    }

    console.log(`[File Extract] ${fileName} (${ext}): ${text.length} chars extracted`);

    return NextResponse.json({
      text,
      fileName,
      fileType: ext,
      charCount: text.length,
    });
  } catch (error) {
    console.error('[File Extract] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to extract text' },
      { status: 500 },
    );
  }
}

// ---------------------------------------------------------------------------
// PDF text extraction (lightweight — no native dependency)
// ---------------------------------------------------------------------------

async function extractPdfText(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());

  // Try dynamic import of pdf-parse v2 (uses PDFParse class)
  try {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    await parser.destroy();
    // result.pages is an array of page objects with .text
    const text = result.pages.map((p: { text: string }) => p.text).join('\n\n');
    return text || '';
  } catch (err) {
    console.warn('[File Extract] pdf-parse failed, trying basic extraction:', err);
    // pdf-parse failed — use basic regex extraction
    return extractPdfTextBasic(buffer);
  }
}

/**
 * Basic PDF text extraction fallback.
 * Handles simple PDFs by extracting text between BT/ET blocks.
 * Won't work for complex PDFs with compressed streams, but catches simple ones.
 */
function extractPdfTextBasic(buffer: Buffer): string {
  const raw = buffer.toString('latin1');
  const textParts: string[] = [];

  // Look for text between parentheses in BT/ET blocks
  const btBlocks = raw.match(/BT[\s\S]*?ET/g) || [];
  for (const block of btBlocks) {
    const texts = block.match(/\(([^)]*)\)/g) || [];
    for (const t of texts) {
      const cleaned = t.slice(1, -1)
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      if (cleaned.trim()) {
        textParts.push(cleaned);
      }
    }
  }

  if (textParts.length === 0) {
    return '[PDF text extraction requires the pdf-parse package. Install it with: npm install pdf-parse]';
  }

  return textParts.join(' ');
}

// ---------------------------------------------------------------------------
// DOCX text extraction (lightweight — reads XML directly)
// ---------------------------------------------------------------------------

async function extractDocxText(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());

  // DOCX is a ZIP containing XML files. We'll extract document.xml
  // Using a lightweight approach without additional dependencies
  try {
    // Try dynamic import of unzipper/jszip
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file('word/document.xml')?.async('string');

    if (!docXml) {
      return '[Could not find document.xml in DOCX file]';
    }

    // Strip XML tags and extract text content
    const text = docXml
      .replace(/<w:br[^>]*\/>/g, '\n') // Line breaks
      .replace(/<\/w:p>/g, '\n')        // Paragraph ends
      .replace(/<\/w:tr>/g, '\n')       // Table row ends
      .replace(/<[^>]+>/g, '')           // All remaining tags
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/\n{3,}/g, '\n\n')       // Collapse excessive newlines
      .trim();

    return text;
  } catch {
    return '[DOCX text extraction requires the jszip package. Install it with: npm install jszip]';
  }
}

export const POST = protectedApi(handlePost as any, 'default');
