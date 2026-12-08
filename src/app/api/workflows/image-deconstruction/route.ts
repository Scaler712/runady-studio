import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { protectedApi, ApiError } from '@/lib/api-utils';
import { AuthenticatedRequest } from '@/lib/api-auth';
import { checkFeatureAccess } from '@/lib/feature-gate';
import { getWorkspaceApiKeys, requireApiKey } from '@/lib/api-keys';

// Gemini 2.5 Pro prose analysis (600–1000 words with full anatomical detail)
// routinely takes 30–60s. GPT-4o high-detail and Claude vision are similar.
// Vercel Hobby caps at 300s; 120s is a comfortable ceiling.
export const maxDuration = 120;

// =============================================================================
// Request shape
// =============================================================================

interface ImageDeconstructionRequest {
  /** Remote URL of the image to analyze */
  imageUrl?: string;
  /** Data-URL base64 image (used when node has an inline upload) */
  imageBase64?: string;
  /** Which vision model to run */
  provider?: 'gemini' | 'openai' | 'anthropic';
  /**
   * Output style:
   *  - `prose` — hyper-detailed reconstruction paragraph (includes anatomy, clothing, etc.)
   *              WARNING: produces explicit anatomical descriptions. Use for art-direction, NOT for
   *              image-gen master reference (will trigger safety filters on fal.ai / nano-banana).
   *  - `json` — structured JSON reconstruction
   *  - `character-ref` — SFW identity-only paragraph (face, hair, skin tone, age, general build,
   *              vibe). Safe for image-gen models. Use this for master reference generation.
   */
  format?: 'prose' | 'json' | 'character-ref';
}

// =============================================================================
// System prompts — distilled from the Nano Banana Pro prompt pack examples
// =============================================================================

const PROSE_SYSTEM_PROMPT = `You are an expert AI image-prompt engineer specializing in PHOTOREALISTIC RECONSTRUCTION prompts for Nano Banana Pro, Flux, and similar image models.

You will be shown an image. Output ONE dense, exhaustive natural-language prompt (600–1000 words, single flowing paragraph, no headings, no bullets, no markdown) that would let another AI perfectly reconstruct this exact image.

COVER EVERY ONE OF THESE CATEGORIES, IN THIS RELATIVE ORDER:

1. Opening: "A photorealistic [shot type — close-up selfie / portrait / mid-shot / full-body] of a [subject: age, gender, ethnicity]"
2. Skin — exact tone (warm medium tan / fair / olive / deep brown), texture (visible pores, natural matte finish, subtle sheen), freckles/moles/blemishes with locations, natural blush placement
3. Hair — length, color (with undertones and highlights/roots), exact style (tight ringlets / messy high ponytail / loose braids / center-parted), where strands fall, flyaways and framing
4. Eyes — shape (almond / round / hooded), color with undertones, lash quality (natural / false / long thick), gaze direction and expression, subtle makeup
5. Brows — thickness, shape, arch
6. Nose — shape, bridge, tip
7. Lips — fullness, shape, color/finish (matte mauve / glossy pink / natural), exact expression (soft smile / pout / biting gesture / parted)
8. Cheekbones and jawline — shape and prominence
9. Body type — slim/athletic/curvy, estimated proportions in inches (e.g., 32-24-34), cup size if visible, height for scaling, anatomical depth details (thoracic/waist/hip depth) for accurate proportions
10. Clothing — EVERY article with material (soft cotton / ribbed knit / satin), fit, color, construction details, collar/neckline, straps, patterns
11. Accessories — jewelry (exact pieces, metals, pendants), nails (polish/art/length), tattoos (location, design, style), visible watches/bags
12. Pose — head tilt direction and degree, body orientation, arm positions, leg placement, hand gestures, shoulder angle, posture (relaxed / squared / leaning)
13. Camera — angle (low straight-on / eye-level / slight high angle), framing (tight portrait crop from X to Y), lens feel (wide ~26mm selfie / 35mm / 50mm portrait), device if implied (iPhone / Canon PowerShot)
14. Environment — location, key background elements, depth, floor/wall materials, props
15. Lighting — primary source and direction, quality (harsh flash / soft window light / golden-hour side-light), shadow placement, highlights on skin/hair/clothing
16. Quality & vibe — resolution marker (4K / 8K razor-sharp), texture emphasis (skin pores, lash detail, fabric weave, hair strands), overall mood/aesthetic (cute casual / office siren / Y2K digicam / candid social media)

CRITICAL RULES:
- Write ONE continuous paragraph. No line breaks between categories. Use commas and "with".
- NO invented details. If something isn't visible, don't guess it — omit it.
- NO beautification: if there are freckles, pores, asymmetry, they stay. Don't slim faces or enlarge eyes.
- Use precise vocabulary: "high-cut side-tie bottoms", "freestanding tub", "Peter Pan collar", "sagittal thoracic depth".
- End with the vibe/aesthetic tag.

Output ONLY the prompt paragraph. No preamble, no "Here is the prompt:", no explanation. Start directly with "A photorealistic".`;

const CHARACTER_REF_SYSTEM_PROMPT = `You are an expert AI character-identity prompt engineer. You will be shown a photo of a person. Output ONE concise natural-language paragraph (120–220 words) describing the person's IDENTITY only, suitable as an image-generation prompt to recreate the same face/character in a different scene.

COVER ONLY:
- Opening: "A photorealistic portrait of a [age range] [gender] with [skin tone]"
- Face shape and bone structure (soft oval, square, heart-shaped)
- Skin — tone (warm medium tan / fair / olive / deep brown), texture (natural, visible pores), visible freckles/moles/birthmarks if any
- Hair — length, color with undertones, exact style (waves / straight / braids / curls), how it falls
- Eyes — shape, color, gaze, natural lashes and brows
- Nose and lips — general shape only (no explicit detail)
- Approximate age and general build ("athletic", "slim", "average", "fuller figure") — DO NOT mention bust size, cup size, cleavage, proportions in inches, waist measurements, or any sexualized anatomical detail
- General clothing CATEGORY only ("casual top", "neutral t-shirt") — do NOT describe fabric, cut, neckline, or anything revealing
- Overall vibe / vibe tag (casual friend / professional / cozy / confident)

STRICT RULES:
- ONE continuous paragraph, no headings or bullets.
- NO sexualized language. NO body measurements. NO cup sizes. NO cleavage, bust, waist-hip ratios.
- NO explicit clothing (no "plunging neckline", no "cropped", no "fitted to her chest", no skin-revealing descriptors).
- If the subject is wearing revealing clothing in the photo, generalize to "a neutral casual top" — the master reference should be a clean, safe portrait suitable for brand content.
- No camera, lighting, or environment details — identity ONLY.
- Output the paragraph ONLY. No preamble.`;

const JSON_SYSTEM_PROMPT = `You are an expert AI image-prompt engineer. You will be shown an image. Output a structured JSON reconstruction prompt following this exact schema:

{
  "subject": {
    "description": "one-sentence overview",
    "attire": "every article of clothing with materials/fits/colors",
    "anatomy": "body type, proportions, skin tone, features visible",
    "accessories": "jewelry, nails, tattoos, bags, eyewear",
    "makeup": "style and emphasis"
  },
  "pose": {
    "type": "e.g. seated mirror selfie",
    "orientation": "e.g. 3/4 rear view, torso twisted",
    "expression": "facial expression + gaze",
    "arms": "position of both arms",
    "legs": "position of both legs",
    "spine": "posture detail"
  },
  "environment": {
    "location": "room/setting",
    "features": "comma-separated key background elements",
    "floor": "floor material"
  },
  "camera": {
    "type": "e.g. smartphone mirror selfie",
    "lens": "focal length equivalent",
    "dof": "depth of field",
    "device": "implied device if any"
  },
  "lighting": {
    "sources": ["array", "of", "light sources"],
    "quality": "mood/temperature/hardness"
  },
  "output": {
    "ratio": "e.g. 3:4",
    "orientation": "portrait | landscape | square",
    "style": "aesthetic label"
  },
  "controls": {
    "pose": "DWPose (1.0)",
    "depth": "ZoeDepth (0.8)"
  },
  "negative_prompt": [
    "body averaging",
    "slimmed proportions",
    "blur",
    "low resolution",
    "illustration",
    "3d render"
  ]
}

RULES:
- Output ONLY valid JSON. No prose before or after. No markdown fences.
- Fill every field. If a field is truly unknowable, use "unknown".
- Be specific and photographic in the language used inside strings.`;

// =============================================================================
// Helpers
// =============================================================================

/** Convert data URL → {mimeType, base64} for Gemini's inlineData format. */
function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[2] };
}

/** Fetch a remote image and return it as {mimeType, base64}. */
async function fetchImageAsBase64(
  url: string,
): Promise<{ mimeType: string; base64: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch image from URL (${res.status})`);
  }
  const mimeType = res.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await res.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  return { mimeType, base64 };
}

// =============================================================================
// Handler
// =============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'workflows');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body: ImageDeconstructionRequest = await request.json();

  if (!body.imageUrl && !body.imageBase64) {
    throw new ApiError('Either imageUrl or imageBase64 is required', 400);
  }

  const provider = body.provider || 'gemini';
  const format = body.format || 'prose';
  const systemPrompt =
    format === 'json' ? JSON_SYSTEM_PROMPT
    : format === 'character-ref' ? CHARACTER_REF_SYSTEM_PROMPT
    : PROSE_SYSTEM_PROMPT;
  const userInstruction =
    format === 'json' ? 'Analyze this image and output the JSON reconstruction prompt now.'
    : format === 'character-ref' ? 'Analyze this image and output the SFW identity-only character reference paragraph now.'
    : 'Analyze this image and output the photorealistic reconstruction prompt paragraph now.';

  // ─── Gemini 2.5 Flash (default — high capacity, rarely 503s) ──────────────
  // Previously defaulted to gemini-2.5-pro, which is chronically rate-limited
  // with "503 Service Unavailable - experiencing high demand" errors during
  // peak hours. Flash has far higher quota + faster response, and for
  // character-ref / prose / json output it's more than good enough.
  // On any failure we transparently fall back to Claude Opus vision using the
  // server-side ANTHROPIC_API_KEY so Google outages can't break the pipeline.
  if (provider === 'gemini') {
    const geminiKey = process.env.GEMINI_API_KEY;

    // Gemini needs inline base64 data
    let imagePayload: { mimeType: string; base64: string };
    if (body.imageBase64) {
      const parsed = parseDataUrl(body.imageBase64);
      if (!parsed) throw new ApiError('Invalid imageBase64 — must be a data URL', 400);
      imagePayload = parsed;
    } else {
      imagePayload = await fetchImageAsBase64(body.imageUrl!);
    }

    // Retry 2.5-flash up to 3 times on transient errors before falling back.
    async function tryGemini(): Promise<string | null> {
      if (!geminiKey) return null;
      const genAI = new GoogleGenerativeAI(geminiKey);
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        systemInstruction: systemPrompt,
      });
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const result = await model.generateContent([
            { text: userInstruction },
            { inlineData: { mimeType: imagePayload.mimeType, data: imagePayload.base64 } },
          ]);
          return result.response.text();
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          // Retry only on 503 / 429 / network — bail on 400/401/etc
          const retryable = /503|429|overloaded|high demand|unavailable|ECONNRESET|fetch failed/i.test(msg);
          if (!retryable) throw err;
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        }
      }
      console.warn('[image-deconstruction] Gemini exhausted retries, will fall back to Opus vision:', lastErr);
      return null;
    }

    // Fallback: Claude Opus 4.6 vision using the SERVER-SIDE Anthropic key.
    // This keeps the user experience seamless when Google is degraded.
    async function fallbackOpusVision(): Promise<string> {
      const anthropicKey = process.env.ANTHROPIC_API_KEY;
      if (!anthropicKey) {
        throw new ApiError(
          'Gemini unavailable and no server-side ANTHROPIC_API_KEY configured for fallback. Try again in a minute or add your own key in node settings.',
          503,
        );
      }
      const anthropic = new Anthropic({ apiKey: anthropicKey });
      const msg = await anthropic.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 2500,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: imagePayload.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
                  data: imagePayload.base64,
                },
              },
              { type: 'text', text: userInstruction },
            ],
          },
        ],
      });
      return msg.content[0].type === 'text' ? msg.content[0].text : '';
    }

    try {
      let text = await tryGemini();
      let usedModel = 'gemini-2.5-flash';
      let usedProvider: 'gemini' | 'anthropic' = 'gemini';
      if (text === null) {
        text = await fallbackOpusVision();
        usedModel = 'claude-opus-4-6';
        usedProvider = 'anthropic';
      }
      if (format === 'json') {
        const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (fenceMatch) text = fenceMatch[1].trim();
      }
      return NextResponse.json({ text, provider: usedProvider, model: usedModel });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown vision error';
      throw new ApiError(`Image analysis failed (Gemini + Opus fallback both failed): ${msg}`, 503);
    }
  }

  // ─── OpenAI GPT-4o (user BYOK) ────────────────────────────────────────────
  if (provider === 'openai') {
    const userKeys = await getWorkspaceApiKeys(request.workspaceId);
    const keyResult = requireApiKey(userKeys, 'openai', 'OpenAI');
    if (!keyResult.valid) throw new ApiError(keyResult.error, 400);

    // OpenAI accepts remote URLs directly OR data URLs (both map to image_url.url)
    const imageUrlForApi = body.imageUrl || body.imageBase64!;
    const openai = new OpenAI({ apiKey: keyResult.key });

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        max_tokens: 2500,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: imageUrlForApi, detail: 'high' } },
              { type: 'text', text: userInstruction },
            ],
          },
        ],
      });
      let text = completion.choices[0]?.message?.content || '';
      if (format === 'json') {
        const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (fenceMatch) text = fenceMatch[1].trim();
      }
      return NextResponse.json({ text, provider: 'openai', model: 'gpt-4o' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown OpenAI error';
      throw new ApiError(`GPT-4o analysis failed: ${msg}`, 500);
    }
  }

  // ─── Anthropic Claude Opus 4.6 (user BYOK) ────────────────────────────────
  if (provider === 'anthropic') {
    const userKeys = await getWorkspaceApiKeys(request.workspaceId);
    const keyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
    if (!keyResult.valid) throw new ApiError(keyResult.error, 400);

    const anthropic = new Anthropic({ apiKey: keyResult.key });

    // Claude prefers URL for remote images; for base64 data URLs we need to
    // split the mime type + payload and send as base64 source.
    let imageBlock: Anthropic.ImageBlockParam;
    if (body.imageUrl && !body.imageUrl.startsWith('data:')) {
      imageBlock = { type: 'image', source: { type: 'url', url: body.imageUrl } };
    } else {
      const dataUrl = body.imageBase64 || body.imageUrl!;
      const parsed = parseDataUrl(dataUrl);
      if (!parsed) throw new ApiError('Invalid image data — expected URL or data URL', 400);
      imageBlock = {
        type: 'image',
        source: {
          type: 'base64',
          media_type: parsed.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
          data: parsed.base64,
        },
      };
    }

    try {
      const message = await anthropic.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 2500,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [imageBlock, { type: 'text', text: userInstruction }],
          },
        ],
      });
      let text = message.content[0].type === 'text' ? message.content[0].text : '';
      if (format === 'json') {
        const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (fenceMatch) text = fenceMatch[1].trim();
      }
      return NextResponse.json({ text, provider: 'anthropic', model: 'claude-opus-4-6' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown Anthropic error';
      throw new ApiError(`Claude analysis failed: ${msg}`, 500);
    }
  }

  throw new ApiError(`Unsupported provider: ${provider}. Use gemini | openai | anthropic.`, 400);
}

export const POST = protectedApi(handlePost, 'default');
