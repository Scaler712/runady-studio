/**
 * LLM models the /api/workflows/llm route accepts (cost guard). Shared with the
 * template test so templates can never ship a model the route rejects.
 */
export const ALLOWED_ANTHROPIC_MODELS: readonly string[] = [
  'claude-sonnet-4-20250514',
  'claude-sonnet-4-6',
  'claude-haiku-4-5-20251001',
  'claude-opus-4-6',
  'claude-3-5-sonnet-20241022',
  'claude-3-5-haiku-20241022',
];

export const ALLOWED_OPENAI_MODELS: readonly string[] = [
  'gpt-4o-mini',
  'gpt-4o',
  'o3-mini',
];

export const ALLOWED_LLM_MODELS: Record<'anthropic' | 'openai', readonly string[]> = {
  anthropic: ALLOWED_ANTHROPIC_MODELS,
  openai: ALLOWED_OPENAI_MODELS,
};
