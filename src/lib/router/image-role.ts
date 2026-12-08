/**
 * Router pre-plan image-role classifier (Phase 3).
 *
 * When the user drops an image, tell the Router what it's FOR:
 *   - "character" — the person who should appear in the ad (UGC talent)
 *   - "product" — the product being advertised
 *   - "style" — a mood/composition reference (ad screenshot, color palette)
 *
 * This changes how the Router wires the image: character → master-reference
 * master+fan-out pattern; product → scene overlay; style → deconstruction
 * feeding scene text.
 *
 * Uses Haiku 4.5 vision — cheapest accurate multimodal. Failures are silent
 * and return null (Router falls back to "image could be anything").
 */

import type Anthropic from '@anthropic-ai/sdk';

const HAIKU_MODEL = 'claude-haiku-4-5';
const TIMEOUT_MS = 20_000;

export interface ImageRole {
  role: 'character' | 'product' | 'style';
  descriptor: string;
  confidence: 'low' | 'medium' | 'high';
}

export async function classifyImageRole(
  anthropic: Anthropic,
  imageUrl: string,
  brief: string,
): Promise<ImageRole | null> {
  const system = `You classify a reference image inside a UGC-ad planning pipeline.

Pick ONE role based on the brief + image:
  - "character" — the image shows a PERSON the user wants as the UGC talent/performer
  - "product" — the image shows the PRODUCT being advertised (bottle, package, device, screenshot of a SaaS UI)
  - "style" — the image is a mood/composition/style reference (an existing ad, a color palette, a vibe shot)

Output JSON ONLY, exactly:
{"role":"character"|"product"|"style","descriptor":"one short sentence","confidence":"low"|"medium"|"high"}

If the image clearly shows a human and the brief mentions UGC/actress/creator/influencer/woman/man → character.
If it shows a product and the brief names it → product.
If ambiguous, use confidence: "low".`;

  const user = `User's brief: ${brief.slice(0, 800)}

What is this image's role in the ad?`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await anthropic.messages.create(
      {
        model: HAIKU_MODEL,
        max_tokens: 200,
        system,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'url', url: imageUrl } },
              { type: 'text', text: user },
            ],
          },
        ],
      },
      { signal: controller.signal },
    );
    const first = res.content[0];
    if (!first || first.type !== 'text') return null;
    const s = first.text.indexOf('{');
    const e = first.text.lastIndexOf('}');
    if (s === -1 || e === -1 || e < s) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(first.text.slice(s, e + 1));
    } catch {
      return null;
    }
    if (typeof parsed !== 'object' || parsed === null) return null;
    const p = parsed as Record<string, unknown>;
    const role = p.role;
    if (role !== 'character' && role !== 'product' && role !== 'style') return null;
    const confidence = p.confidence;
    const normConfidence: ImageRole['confidence'] =
      confidence === 'low' || confidence === 'high' ? confidence : 'medium';
    const descriptor = typeof p.descriptor === 'string' ? p.descriptor.trim().slice(0, 240) : '';
    return { role, descriptor, confidence: normConfidence };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
