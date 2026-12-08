import { NextResponse } from "next/server";
import { z } from "zod";
import { protectedApi } from "@/lib/api-utils";
import type { AuthenticatedRequest } from "@/lib/api-utils";

const validateSchema = z.object({
  provider: z.string(),
  key: z.string().min(1),
});

/**
 * Lightweight API key validation per provider.
 * Makes a minimal API call to verify the key is valid.
 */
export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = validateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { provider, key } = parsed.data;

  try {
    const result = await validateProviderKey(provider, key);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({
      valid: false,
      error: error instanceof Error ? error.message : "Validation failed",
    });
  }
});

async function validateProviderKey(
  provider: string,
  key: string
): Promise<{ valid: boolean; error?: string; info?: string }> {
  switch (provider) {
    case "openai": {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) return { valid: true, info: "Connected to OpenAI" };
      if (res.status === 401) return { valid: false, error: "Invalid API key" };
      return { valid: false, error: `OpenAI returned ${res.status}` };
    }

    case "anthropic": {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1,
          messages: [{ role: "user", content: "hi" }],
        }),
      });
      // 200 = valid, 401 = invalid key, other = could be rate limit etc
      if (res.ok || res.status === 429) return { valid: true, info: "Connected to Anthropic" };
      if (res.status === 401) return { valid: false, error: "Invalid API key" };
      return { valid: false, error: `Anthropic returned ${res.status}` };
    }

    case "elevenlabs": {
      const res = await fetch("https://api.elevenlabs.io/v1/user", {
        headers: { "xi-api-key": key },
      });
      if (res.ok) return { valid: true, info: "Connected to ElevenLabs" };
      if (res.status === 401) return { valid: false, error: "Invalid API key" };
      return { valid: false, error: `ElevenLabs returned ${res.status}` };
    }

    case "fal": {
      const res = await fetch("https://queue.fal.run/fal-ai/flux/schnell", {
        method: "POST",
        headers: {
          Authorization: `Key ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: "test", image_size: "square_hd" }),
      });
      // 401/403 = bad key, anything else (including 422) = key is valid
      if (res.status === 401 || res.status === 403)
        return { valid: false, error: "Invalid API key" };
      return { valid: true, info: "Connected to FAL.ai" };
    }

    case "replicate": {
      const res = await fetch("https://api.replicate.com/v1/account", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) return { valid: true, info: "Connected to Replicate" };
      if (res.status === 401) return { valid: false, error: "Invalid API key" };
      return { valid: false, error: `Replicate returned ${res.status}` };
    }

    case "apify": {
      const res = await fetch("https://api.apify.com/v2/users/me", {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) return { valid: true, info: "Connected to Apify" };
      if (res.status === 401) return { valid: false, error: "Invalid API key" };
      return { valid: false, error: `Apify returned ${res.status}` };
    }

    // For providers without a lightweight validation endpoint,
    // just check the key format
    case "kie":
    case "wavespeed":
    case "minimax":
    case "resemble":
    case "creatomate":
    case "lipsync":
    case "mirage":
      if (key.length >= 10) {
        return { valid: true, info: `Key format looks valid for ${provider}` };
      }
      return { valid: false, error: "Key seems too short" };

    default:
      return { valid: false, error: `Unknown provider: ${provider}` };
  }
}
