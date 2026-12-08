import { NextResponse } from "next/server";
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { generateBrollSchema } from '@/lib/validations';
import { getUserApiKeysFromDB, requireApiKey } from '@/lib/api-keys';

const KIE_BASE_URL = "https://api.kie.ai/api/v1";

// B-Roll scene templates for common UGC contexts
const BROLL_TEMPLATES = {
  "lifestyle": [
    "Hands preparing coffee in morning light, steam rising, cozy atmosphere",
    "Person stretching by window with natural sunlight, peaceful morning routine",
    "Walking through park with golden hour lighting, nature sounds implied",
    "Hands typing on laptop at modern desk, productive work environment",
    "Close-up of skincare routine, applying product with gentle motions",
  ],
  "product-focus": [
    "Product on clean white surface with soft shadows, minimal aesthetic",
    "Hands unboxing product with excitement, ASMR-style details",
    "Product in use with smooth motion, professional lighting",
    "Before and after comparison shot, split screen style",
    "Product ingredients or components laid out artistically",
  ],
  "emotional": [
    "Person looking in mirror with confident smile, self-love moment",
    "Friends laughing together in natural setting, genuine connection",
    "Peaceful morning routine, sunlight streaming through windows",
    "Celebration moment, subtle joy and satisfaction",
    "Relaxation scene, person unwinding after long day",
  ],
  "food-wellness": [
    "Fresh ingredients being prepared, vibrant colors, kitchen setting",
    "Smoothie being blended with fruits and supplements visible",
    "Healthy meal plated beautifully, natural lighting",
    "Person drinking water or tea mindfully, wellness vibes",
    "Workout equipment with morning light, motivation scene",
  ],
  "tech-modern": [
    "Smartphone screen with app interface, modern setup",
    "Clean desk setup with tech products, organized aesthetic",
    "Person using device seamlessly, integrated into daily life",
    "Data visualization or results displayed on screen",
    "Smart home environment, technology enhancing life",
  ],
};

export const POST = protectedApi(async (request: AuthenticatedRequest) => {

  try {
    const body = await validateBody(request, generateBrollSchema);
    const {
      context,
      category,
      style,
      count,
      aspectRatio,
      duration,
    } = body;

    // Get user's KIE API key via BYOK
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const kieResult = requireApiKey(userKeys, "kie", "Kie.ai");

    if (!kieResult.valid) {
      // Return mock suggestions if API not configured
      const template = BROLL_TEMPLATES[category as keyof typeof BROLL_TEMPLATES] || BROLL_TEMPLATES.lifestyle;
      return NextResponse.json({
        suggestions: template.slice(0, count || 3),
        category,
        note: "API not configured - showing template suggestions",
      });
    }

    const KIE_API_KEY = kieResult.key;

    // Generate B-roll suggestions using AI
    const brollPrompts = [];
    const template = BROLL_TEMPLATES[category as keyof typeof BROLL_TEMPLATES] || BROLL_TEMPLATES.lifestyle;
    
    // Customize templates based on context
    const customizedPrompts = template.map(t => {
      if (context) {
        return `${t}, contextual to ${context}`;
      }
      return t;
    });

    // Generate actual videos if requested
    if (body.generate) {
      const tasks = [];
      const promptsToGenerate = customizedPrompts.slice(0, count || 3);

try {
      for (const prompt of promptsToGenerate) {
        const response = await fetch(`${KIE_BASE_URL}/jobs/createTask`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${KIE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "kling-2.6/text-to-video",
            input: {
              prompt: `Cinematic B-roll footage: ${prompt}. ${style || 'Professional, high-quality, smooth motion'}. Perfect for UGC video overlay.`,
              duration: String(duration || 5),
              aspect_ratio: aspectRatio || "9:16",
              negative_prompt: "text, watermark, logos, faces talking, interview, person speaking to camera",
              cfg_scale: 0.5,
            },
          }),
        });

        const data = await response.json();
        if (data.code === 200 && data.data?.taskId) {
          tasks.push({
            taskId: data.data.taskId,
            prompt,
          });
        }
      }

      return NextResponse.json({
        tasks,
        message: `Started generating ${tasks.length} B-roll clips`,
      });
      } catch (generateError) {
throw generateError;
      }
    }

    return NextResponse.json({
      suggestions: customizedPrompts.slice(0, count || 5),
      category,
      templates: Object.keys(BROLL_TEMPLATES),
    });
  } catch (error) {
    console.error("B-roll generation error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate B-roll" },
      { status: 500 }
    );
  }
});

export const GET = protectedApi(async () => {
  return NextResponse.json({
    categories: Object.keys(BROLL_TEMPLATES).map(key => ({
      id: key,
      name: key.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
      examples: BROLL_TEMPLATES[key as keyof typeof BROLL_TEMPLATES].slice(0, 2),
    })),
  });
});
