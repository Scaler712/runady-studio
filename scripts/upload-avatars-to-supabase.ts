#!/usr/bin/env npx tsx
/**
 * Download avatar images from temp CDN and upload to Supabase storage.
 * Updates avatar-library.json with permanent Supabase URLs.
 *
 * Usage:
 *   npx tsx scripts/upload-avatars-to-supabase.ts
 *   npx tsx scripts/upload-avatars-to-supabase.ts --limit 10
 *   npx tsx scripts/upload-avatars-to-supabase.ts --start 50 --limit 20
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET = 'Media';
const FOLDER = 'stock-avatars';

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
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
}

// Parse CLI args
const args = process.argv.slice(2);
function getArg(name: string, defaultVal: number): number {
  const idx = args.indexOf(`--${name}`);
  if (idx !== -1 && args[idx + 1]) return parseInt(args[idx + 1], 10);
  return defaultVal;
}

const LIMIT = getArg('limit', 999);
const START = getArg('start', 1);

const JSON_PATH = path.resolve(process.cwd(), 'public/data/avatar-library.json');

async function uploadAvatar(avatar: StockAvatar): Promise<string> {
  const imageUrl = avatar.imageUrl!;

  // Download image
  const res = await fetch(imageUrl);
  if (!res.ok) throw new Error(`Failed to download: ${res.status}`);

  const contentType = res.headers.get('content-type') || 'image/png';
  const ext = contentType.includes('jpeg') || contentType.includes('jpg') ? 'jpg' : 'png';
  const buffer = Buffer.from(await res.arrayBuffer());

  // Upload to Supabase storage
  const filePath = `${FOLDER}/avatar-${avatar.id}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, buffer, {
      contentType,
      upsert: true,
    });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  // Get public URL
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

async function main() {
  const raw = fs.readFileSync(JSON_PATH, 'utf-8');
  const avatars: StockAvatar[] = JSON.parse(raw);

  // Find avatars that still point to temp CDN
  const toUpload = avatars
    .filter(
      (a) =>
        a.id >= START &&
        a.imageUrl &&
        (a.imageUrl.includes('tempfile.aiquickdraw.com') || a.imageUrl.includes('kie.ai'))
    )
    .slice(0, LIMIT);

  if (toUpload.length === 0) {
    console.log('All avatars already on Supabase storage.');
    return;
  }

  console.log(`Uploading ${toUpload.length} avatars to Supabase storage...\n`);

  let success = 0;
  let failed = 0;

  for (const avatar of toUpload) {
    const label = `Avatar #${avatar.id}`;
    process.stdout.write(`${label}: downloading & uploading...`);

    try {
      const newUrl = await uploadAvatar(avatar);

      // Update in array
      const idx = avatars.findIndex((a) => a.id === avatar.id);
      if (idx !== -1) avatars[idx].imageUrl = newUrl;

      // Save after each success
      fs.writeFileSync(JSON_PATH, JSON.stringify(avatars, null, 2));
      console.log(` done!`);
      console.log(`  -> ${newUrl}`);
      success++;
    } catch (err) {
      console.log(` FAILED: ${err instanceof Error ? err.message : err}`);
      failed++;
    }
  }

  console.log(`\nDone! ${success} uploaded, ${failed} failed.`);
}

main().catch(console.error);
