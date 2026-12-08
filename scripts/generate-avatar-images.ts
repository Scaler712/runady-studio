#!/usr/bin/env npx tsx
/**
 * Generate avatar images for the stock avatar library using Kie.ai Nano Banana 2.
 *
 * Usage:
 *   npx tsx scripts/generate-avatar-images.ts          # first 5 avatars
 *   npx tsx scripts/generate-avatar-images.ts --limit 10
 *   npx tsx scripts/generate-avatar-images.ts --start 6 --limit 5
 *
 * Requires KIE_AI_API_KEY in .env.local
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load env from .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const KIE_API_BASE = 'https://api.kie.ai/api/v1';
const API_KEY = process.env.KIE_AI_API_KEY;

if (!API_KEY) {
  console.error('ERROR: KIE_AI_API_KEY not found in .env.local');
  process.exit(1);
}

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

const LIMIT = getArg('limit', 5);
const START = getArg('start', 1); // 1-indexed avatar ID

const JSON_PATH = path.resolve(process.cwd(), 'public/data/avatar-library.json');

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${KIE_API_BASE}/jobs/createTask`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'nano-banana-2',
      input: {
        prompt,
        image_input: [],
        aspect_ratio: '9:16',
        resolution: '4K',
        output_format: 'png',
      },
    }),
  });

  const data = await res.json();
  if (data.code !== 200) throw new Error(`Create task failed: ${data.msg}`);
  return data.data.taskId;
}

async function pollTask(taskId: string): Promise<string> {
  const maxAttempts = 60; // 5 minutes
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 5000));

    const res = await fetch(`${KIE_API_BASE}/jobs/recordInfo?taskId=${taskId}`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });
    const data = await res.json();

    if (data.data.state === 'success' && data.data.resultJson) {
      const result = JSON.parse(data.data.resultJson);
      const urls: string[] = result.resultUrls || [];
      if (urls.length > 0) return urls[0];
      throw new Error('No image URL in result');
    }

    if (data.data.state === 'fail') {
      throw new Error(`Task failed: ${data.data.failMsg || 'Unknown error'}`);
    }

    process.stdout.write('.');
  }

  throw new Error('Timed out waiting for image generation');
}

async function main() {
  const raw = fs.readFileSync(JSON_PATH, 'utf-8');
  const avatars: StockAvatar[] = JSON.parse(raw);

  // Find avatars that need images, starting from START id
  const toGenerate = avatars
    .filter((a) => a.id >= START && !a.imageUrl)
    .slice(0, LIMIT);

  if (toGenerate.length === 0) {
    console.log('No avatars need image generation in the specified range.');
    return;
  }

  console.log(`Generating images for ${toGenerate.length} avatars (IDs: ${toGenerate.map((a) => a.id).join(', ')})...\n`);

  for (const avatar of toGenerate) {
    const label = `Avatar #${avatar.id} (${avatar.gender} ${avatar.ageGroup}, ${avatar.emotion})`;
    process.stdout.write(`${label}: creating task`);

    try {
      const taskId = await createTask(avatar.prompt);
      process.stdout.write(` [${taskId}] polling`);

      const imageUrl = await pollTask(taskId);
      console.log(` done!`);

      // Update avatar in array
      const idx = avatars.findIndex((a) => a.id === avatar.id);
      if (idx !== -1) avatars[idx].imageUrl = imageUrl;

      // Write back after each success
      fs.writeFileSync(JSON_PATH, JSON.stringify(avatars, null, 2));
      console.log(`  -> ${imageUrl}\n`);
    } catch (err) {
      console.log(` FAILED: ${err instanceof Error ? err.message : err}`);
    }

    // Small delay between requests to avoid rate limiting
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log('Done!');
}

main().catch(console.error);
