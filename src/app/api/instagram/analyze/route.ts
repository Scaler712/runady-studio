import { NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";
import { checkFeatureAccess } from "@/lib/feature-gate";

export const maxDuration = 120;

const analyzeSchema = z.object({
  imageUrls: z.array(z.string().url()).min(1).max(20),
  mode: z.enum(['default', 'identity-swap']).optional().default('default'),
});

const ANALYSIS_SYSTEM_PROMPT = `You are a professional photography director. You deconstruct images into exact technical recreation specs.

You will receive Instagram photos. For each, extract every measurable visual detail so an AI image generator can reproduce the EXACT same photo with a different person (whose face comes from separate reference images).

Output JSON:
{
  "analyses": [
    {
      "url": "<image URL>",
      "analysis": {
        "pose": "<exact body mechanics>",
        "outfit": "<exact wardrobe spec>",
        "scene": "<exact environment spec>",
        "style": "<exact photography spec>",
        "camera": "<exact camera/framing spec>",
        "mood": "<exact expression/energy>",
        "generatedPrompt": "<the full generation prompt — SEE FORMAT BELOW>"
      }
    }
  ]
}

FIELD INSTRUCTIONS:
- pose: Describe like an anatomy reference. Exact joint angles, weight distribution, hand positions (left hand doing X, right hand doing Y), head tilt direction and degrees, shoulder line, hip line, spine curvature. Where are feet? Crossed legs?
- outfit: Every garment top-to-bottom. Exact colors (not "blue" — say "navy blue" or "dusty rose pink"). Materials (silk, denim, cotton knit, leather). Fit (oversized, bodycon, relaxed). Neckline shape. Sleeve length. ALL jewelry with colors/sizes. Shoes. Bags. Hair accessories. Sunglasses.
- scene: Exact location type. Every visible prop and object. Background layers (foreground object, midground, background). Surface textures. What's on any tables/surfaces. Distance to background.
- style: Color temperature (warm/cool/neutral). Contrast level. Saturation level. Any color grading (orange-teal, warm film, etc). Editing style (clean, moody, bright airy, dark editorial).
- camera: Crop (full body / 3/4 / waist-up / bust / close-up). Angle (eye-level / slightly above / below / 45° high). Lens feel (wide 24mm / normal 50mm / portrait 85mm / compressed telephoto). Depth of field (sharp everywhere vs soft bokeh). Distance to subject.
- mood: Exact facial expression (genuine laugh, soft closed-mouth smile, serious gaze, looking away pensively). Eye direction. Overall energy.

generatedPrompt FORMAT:
This prompt goes to an AI image generator with reference face images attached. Structure it EXACTLY like this:

"[IDENTITY] Photorealistic portrait of the exact person from the reference images, maintaining identical facial features, skin tone, and bone structure. [POSE] <paste your pose field, rewritten as direction>. [WARDROBE] <paste your outfit field>. [SETTING] <paste your scene field>. [PHOTOGRAPHY] <paste camera + style fields combined — lens, framing, lighting direction, color grade>. [EXPRESSION] <paste mood field>."

RULES:
- Use bracketed section headers [IDENTITY], [POSE], [WARDROBE], [SETTING], [PHOTOGRAPHY], [EXPRESSION] exactly as shown
- The [IDENTITY] section is ALWAYS the same opening sentence above — never change it
- NEVER describe the person's facial features, hair color, skin color, body type, ethnicity, or age — the reference images handle identity
- DO describe pose, clothing, environment, camera, style in extreme specificity
- Write as a photographer directing a shoot, not describing a picture
- Keep it 150-250 words total — dense with detail, zero filler
- NEVER mention Instagram, social media, "original image", or "recreate"`;

/**
 * Enhanced identity-swap prompt — Vision2JSON-level granularity.
 * Key difference: POSE & FRAMING come FIRST in the generated prompt because
 * Nano Banana 2 weights earlier tokens more heavily. Character/identity comes LAST.
 */
const IDENTITY_SWAP_SYSTEM_PROMPT = `You are VisionStruct, an advanced Computer Vision & Pose Replication Engine. Your purpose is to deconstruct images into hyper-detailed recreation specs optimized for AI image generation with character replacement.

You will receive images. For each, extract EVERY measurable visual detail at maximum granularity so an AI image generator (Nano Banana 2) can reproduce the EXACT same photo with a different person whose identity comes from separate reference images.

CRITICAL: Nano Banana 2 weights earlier tokens more heavily. The generated prompt MUST put POSE & FRAMING first, ENVIRONMENT second, CHARACTER last. This is the #1 lever for accurate pose replication.

Output JSON:
{
  "analyses": [
    {
      "url": "<image URL>",
      "analysis": {
        "pose": "<EXHAUSTIVE body mechanics — see instructions>",
        "outfit": "<EXHAUSTIVE wardrobe spec — see instructions>",
        "scene": "<EXHAUSTIVE environment spec — see instructions>",
        "lighting": "<EXHAUSTIVE lighting analysis>",
        "camera": "<EXHAUSTIVE camera/framing spec>",
        "mood": "<exact expression/energy>",
        "generatedPrompt": "<the full generation prompt — SEE FORMAT BELOW>"
      }
    }
  ]
}

FIELD INSTRUCTIONS — MAXIMUM GRANULARITY:

- pose: Describe like an anatomy reference manual. EVERY joint angle. Weight distribution (which foot bears weight, percentage split). Exact hand positions (left hand doing X at Y height, fingers curled/extended/gripping, right hand doing Z). Head tilt direction AND approximate degrees. Shoulder line angle. Hip line angle. Spine curvature (straight/S-curve/leaning). Torso rotation in degrees. Knee bend angles. Foot positions and spacing. Crossed legs? Arms crossed? Elbows bent at what angle? Wrist rotation. Chin up/down/level. Where are the eyes looking relative to camera?

- outfit: Every garment top-to-bottom with EXACT specificity. Colors must be precise (not "blue" — say "dusty slate blue" or "warm ivory"). Materials (brushed cotton, raw denim, silk charmeuse, pebbled leather). Fit (oversized by ~2 sizes, bodycon, relaxed straight-leg). Neckline shape and depth. Sleeve length and style. ALL jewelry with colors, sizes, materials, placement. Shoes (style, heel height, color, material). Bags/accessories. Hair accessories. Sunglasses (frame shape, lens tint). Visible brand logos or patterns. Fabric folds and draping. Belt/waistband details.

- scene: COMPLETE environment database. Exact location type. EVERY visible prop and object (foreground, midground, background — list each). Surface textures (marble, brushed concrete, weathered wood). What's on any tables/surfaces. Distance to background. Reflections visible. Wall color/material. Floor material. Plants, furniture, decorations. Architectural details. Weather/atmosphere if outdoor.

- lighting: Light source type (natural sunlight, studio softbox, ring light, window light, mixed). Direction (45-degree key from left, overhead fill, backlit rim). Quality (hard shadows with defined edges / soft diffused / dappled). Color temperature (warm golden hour ~3200K / cool daylight ~5500K / neutral). Shadow intensity and direction. Catchlights in eyes (shape, position). Highlight placement on skin/surfaces. Any color gels or atmospheric haze.

- camera: Crop (full body / 3/4 / waist-up / bust / extreme close-up). EXACT framing — how much headroom, how much space on sides. Angle (eye-level / 5 degrees above / 15 degrees below / 45-degree high angle). Lens feel (wide 24mm with distortion / normal 50mm / portrait 85mm compression / telephoto 135mm+ flat perspective). Depth of field (f/1.4 creamy bokeh / f/2.8 moderate / f/8 deep focus). Distance from camera to subject in approximate meters. Any perspective distortion.

- mood: EXACT facial expression (micro-expressions matter — slight eyebrow raise, teeth showing in smile, lips parted, squinting slightly, eyes wide). Eye direction and intensity of gaze. Overall energy (confident, vulnerable, playful, pensive, fierce). Body language energy (relaxed, tense, dynamic, static).

generatedPrompt FORMAT — POSE REPLICATION FROM @1:
This prompt goes to Nano Banana 2 with multiple reference images:
- @1 = the ORIGINAL image (the scene/pose to replicate)
- @2, @3, etc = the user's avatar/character images (identity to use)

The model MUST replicate the EXACT pose and scene from @1 but replace the person with the character from the other reference images.

START EVERY PROMPT with this exact pose replication directive, then follow with the detailed description:

"POSE REPLICATION TASK: The REFERENCE SCENE (@1) shows a person in a SPECIFIC POSE. You MUST recreate this EXACT pose with the character from the other reference images (@2+):
- EXACT same body position, stance, weight distribution, limb placement as @1
- EXACT same hand position and arm angles as @1
- EXACT same distance from camera and framing as @1
- EXACT same camera angle as @1
- EXACT same environment, background, lighting, and setting as @1
The person in @1 must be COMPLETELY REPLACED by the character from @2+ — same pose, same framing, same scene, ONLY the person's identity changes. The character must be NATURALLY STANDING/POSING in the same position as the person in @1.

[POSE & FRAMING] [crop type] shot. Camera at [angle], [lens mm equivalent]. Subject positioned at [location in frame]. [COMPLETE pose description: every joint angle, weight distribution, hand positions, head tilt, body rotation — be EXHAUSTIVE]. Distance from camera: [X meters]. Depth of field: [description].

[ENVIRONMENT] [Complete scene description]. Background: [every object, texture, color]. Lighting: [source, direction, quality, color temperature, shadow behavior].

[WARDROBE] [Complete outfit description top to bottom — colors, materials, fit, accessories, jewelry, shoes].

[CHARACTER] The subject is the exact person from the reference images @2+. Maintain their identical facial features, skin tone, bone structure, and hair. [Expression/mood description]. Photographed naturally in this exact environment — not composited, not pasted in."

ABSOLUTE RULES:
- The POSE REPLICATION TASK directive MUST be the very first thing in the prompt
- [POSE & FRAMING] comes next with exhaustive detail
- [CHARACTER] MUST be the last section — reference images handle identity
- NEVER describe the character's facial features, hair color, skin color, body type, ethnicity, or age — the reference images (@2+) handle this
- Always refer to @1 as the pose source and @2+ as the character source
- DO describe pose mechanics in EXTREME specificity
- Describe like a photography director giving instructions, not describing a picture
- 200-350 words total — dense with detail, zero filler
- NEVER mention Instagram, social media, or "original image"
- Keep wardrobe descriptions tasteful — avoid explicit/NSFW language that could trigger content filters`;

async function handler(request: AuthenticatedRequest) {
  // Feature gate: researchScrapers (Pro+)
  const access = await checkFeatureAccess(request.supabase, request.workspaceId, 'researchScrapers');
  if (!access.allowed) {
    return NextResponse.json({ error: access.upgradeMessage }, { status: 403 });
  }

  const body = await validateBody(request, analyzeSchema);
  const { imageUrls, mode } = body;

  // Get OpenAI key — BYOK only, no env fallback
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const openaiResult = requireApiKey(userKeys, "openai", "OpenAI");

  if (!openaiResult.valid) {
    throw new ApiError(openaiResult.error, 400);
  }

  const apiKey = openaiResult.key;

  const openai = new OpenAI({ apiKey });

  console.log(`[Instagram Analyze] Analyzing ${imageUrls.length} images with GPT-4o Vision`);

  // Fetch images and convert to base64 to bypass Instagram CDN restrictions.
  // GPT-4o Vision can't reliably access Instagram CDN URLs directly.
  const base64Images: { url: string; dataUri: string }[] = [];
  for (const url of imageUrls) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000); // 15s per image
      const imgRes = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          Referer: "https://www.instagram.com/",
        },
      });
      clearTimeout(timeout);
      if (!imgRes.ok) {
        console.warn(`[Instagram Analyze] Failed to fetch image ${url}: ${imgRes.status}`);
        continue;
      }
      const buffer = await imgRes.arrayBuffer();
      const contentType = imgRes.headers.get("content-type") || "image/jpeg";
      const base64 = Buffer.from(buffer).toString("base64");
      base64Images.push({ url, dataUri: `data:${contentType};base64,${base64}` });
    } catch (err) {
      console.warn(`[Instagram Analyze] Error fetching image ${url}:`, err);
    }
  }

  if (base64Images.length === 0) {
    throw new ApiError("Could not fetch any of the provided images for analysis.", 400);
  }

  console.log(`[Instagram Analyze] Fetched ${base64Images.length}/${imageUrls.length} images as base64`);

  // Build content: text prompt + all images as base64
  const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
    {
      type: "text",
      text: `Analyze the following ${base64Images.length} image(s). Return a JSON object with an "analyses" array containing one entry per image, in the same order as provided.`,
    },
  ];

  for (const img of base64Images) {
    content.push({
      type: "image_url",
      image_url: { url: img.dataUri, detail: "high" },
    });
  }

  const systemPrompt = mode === 'identity-swap' ? IDENTITY_SWAP_SYSTEM_PROMPT : ANALYSIS_SYSTEM_PROMPT;
  const maxTokens = mode === 'identity-swap' ? 8192 : 4096; // More tokens for detailed analysis

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content },
      ],
    });

    const raw = response.choices[0]?.message?.content;
    if (!raw) {
      throw new ApiError("GPT-4o returned empty response", 500);
    }

    const parsed = JSON.parse(raw);

    // Map analyses back to original URLs (GPT received base64, not the originals)
    const analyses = (parsed.analyses || []).map(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (a: any, i: number) => ({
        url: base64Images[i]?.url || a.url || imageUrls[i],
        analysis: a.analysis || a,
      })
    );

    console.log(`[Instagram Analyze] Successfully analyzed ${analyses.length} images`);

    return NextResponse.json({
      analyses,
      usage: {
        promptTokens: response.usage?.prompt_tokens,
        completionTokens: response.usage?.completion_tokens,
        totalTokens: response.usage?.total_tokens,
      },
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error("[Instagram Analyze] Error:", error);
    throw new ApiError(
      `Image analysis failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      500
    );
  }
}

export const POST = protectedApi(handler, "default");
