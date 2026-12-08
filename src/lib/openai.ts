import OpenAI from "openai";

// Model constants for easy reference
export const MODELS = {
  GPT4O_MINI: "gpt-4o-mini", // Fast, cheap, good for script generation
  GPT4O: "gpt-4o", // More capable, for complex tasks
} as const;

export type ModelType = (typeof MODELS)[keyof typeof MODELS];

/**
 * Create an OpenAI client with the provided API key (BYOK model).
 * No caching — each call gets a fresh client with the user's key.
 */
export function createOpenAIClient(apiKey: string): OpenAI {
  return new OpenAI({ apiKey });
}

/**
 * Legacy singleton for backward compatibility during migration.
 * Uses process.env.OPENAI_API_KEY. Will be removed after full BYOK migration.
 */
let _legacyClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "Missing OPENAI_API_KEY environment variable. Add it to your .env.local file."
    );
  }

  if (!_legacyClient) {
    _legacyClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  return _legacyClient;
}
