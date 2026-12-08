#!/usr/bin/env npx tsx
/**
 * Generate compressed thumbnails from full-size avatar images in Supabase storage.
 * Downloads each full image, resizes to 400px wide JPEG, uploads as thumbnail.
 * Updates avatar-library.json with a thumbnailUrl field.
 *
 * Usage:
 *   npx tsx scripts/generate-avatar-thumbnails.ts
 *   npx tsx scripts/generate-avatar-thumbnails.ts --limit 10
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET = 'Media';
const FOLDER = 'stock-avatars/thumbs';
const THUMB_WIDTH = 400;
const JPEG_QUALITY = 75;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('ERROR: Missing env vars');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

interface StockAvatar {
  id: number;
  gender: string;
  ageGroup: string;
  skinTone: string | null;
  hairColor: string | null;
  emotion: string;
  setting: string;
  shotType: string;
  lighting: string;
  prompt: string;
  imageUrl: string | null;
  thumbnailUrl?: string | null;
}

const args = process.argv.slice(2);
function getArg(name: string, defaultVal: number): number {
  const idx = args.indexOf(`--${name}`);
  if (idx !== -1 && args[idx + 1]) return parseInt(args[idx + 1], 10);
  return defaultVal;
}

const LIMIT = getArg('limit', 999);
const START = getArg('start', 1);

const JSON_PATH = path.resolve(process.cwd(), 'public/data/avatar-library.json');

async function createThumbnail(avatar: StockAvatar): Promise<string> {
  const imageUrl = avatar.imageUrl!;

  // Download full image
  const res = await fetch(imageUrl);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());

  // Resize and compress with sharp
  const thumb = await sharp(buffer)
    .resize(THUMB_WIDTH, undefined, { withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer();

  const sizeMB = (buffer.length / 1024 / 1024).toFixed(1);
  const thumbKB = (thumb.length / 1024).toFixed(0);
  process.stdout.write(` (${sizeMB}MB -> ${thumbKB}KB)`);

  // Upload thumbnail
  const filePath = `${FOLDER}/avatar-${avatar.id}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, thumb, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

async function main() {
  const raw = fs.readFileSync(JSON_PATH, 'utf-8');
  const avatars: StockAvatar[] = JSON.parse(raw);

  const toProcess = avatars
    .filter((a) => a.id >= START && a.imageUrl && !a.thumbnailUrl)
    .slice(0, LIMIT);

  if (toProcess.length === 0) {
    console.log('All avatars already have thumbnails.');
    return;
  }

  console.log(`Generating thumbnails for ${toProcess.length} avatars...\n`);

  let success = 0;
  let failed = 0;

  for (const avatar of toProcess) {
    process.stdout.write(`Avatar #${avatar.id}: downloading`);

    try {
      const thumbUrl = await createThumbnail(avatar);

      const idx = avatars.findIndex((a) => a.id === avatar.id);
      if (idx !== -1) avatars[idx].thumbnailUrl = thumbUrl;

      fs.writeFileSync(JSON_PATH, JSON.stringify(avatars, null, 2));
      console.log(` done!`);
      success++;
    } catch (err) {
      console.log(` FAILED: ${err instanceof Error ? err.message : err}`);
      failed++;
    }
  }

  console.log(`\nDone! ${success} thumbnails created, ${failed} failed.`);
}

main().catch(console.error);
