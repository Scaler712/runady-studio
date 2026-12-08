/**
 * Per-agent starter prompts shown in the empty state. Clicking one fills
 * the composer (doesn't auto-send — user still hits Enter).
 */

export const AGENT_SUGGESTIONS: Record<string, { ask: string[]; agent: string[] }> = {
  producer: {
    ask: [
      'Summarize what this canvas currently produces.',
      'Which scene has the weakest hook?',
      'How much does this workflow cost to run end-to-end?',
    ],
    agent: [
      'Build me a 3-scene PAS UGC ad for a skincare serum, Veo 3.1, vertical 9:16.',
      'Build a social-proof 4-scene ad for a coffee brand with character consistency.',
      'Replace the current workflow with a Kling 3.0 multi-shot version.',
    ],
  },
  scriptwriter: {
    ask: [
      'Audit the per-scene word counts against durations.',
      'Does Scene 1 have a strong enough hook?',
    ],
    agent: [
      'Rewrite all scene scripts using AIDA with 2.5 words per second.',
      'Tighten Scene 2 — it feels too long for a 6s clip.',
    ],
  },
  director: {
    ask: [
      'Which scenes are missing shot-type and camera movement?',
      'Is the character locked across scenes?',
    ],
    agent: [
      'Lock the character across every scene using the master reference image.',
      'Add element_image edges for all Kling 3.0 scenes.',
    ],
  },
  optimizer: {
    ask: [
      'Where can I save cost without losing quality?',
      'Which model swaps would give the biggest speed win?',
    ],
    agent: [
      'Swap every Veo 3.1 node to Veo 3.1 Fast for faster iteration, quote the cost delta.',
      'Consolidate adjacent single-shot Kling 3.0 scenes into multi-shot calls.',
    ],
  },
};

export function getSuggestions(agentSlug: string, mode: 'ask' | 'agent'): string[] {
  return AGENT_SUGGESTIONS[agentSlug]?.[mode] ?? AGENT_SUGGESTIONS.producer[mode];
}
