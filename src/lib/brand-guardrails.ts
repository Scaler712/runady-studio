// Brand Guardrails System
// Enforce brand consistency across all generated content

export interface BrandGuardrails {
  // Brand Voice
  voiceTone: string; // e.g., "friendly and approachable", "professional and authoritative"
  voicePersonality: string[]; // e.g., ["witty", "empathetic", "confident"]

  // Required Elements
  requiredPhrases: string[]; // Must include these phrases/keywords
  requiredHashtags: string[]; // Hashtags to always include
  callToAction: string; // Default CTA to use

  // Forbidden Elements
  forbiddenWords: string[]; // Never use these words
  forbiddenTopics: string[]; // Topics to avoid
  competitorMentions: string[]; // Competitor names to never mention

  // Visual Guidelines
  visualStyle: string; // e.g., "clean and minimal", "bold and vibrant"
  colorPreferences: string[]; // Preferred colors
  avoidColors: string[]; // Colors to avoid

  // Content Rules
  maxClaimsPerVideo: number; // Limit on product claims
  requireDisclaimer: boolean; // Whether to add disclaimer
  disclaimerText: string; // Custom disclaimer text

  // Target Audience
  audienceDescription: string; // Detailed audience description
  audiencePainPoints: string[]; // Key pain points to address
  audienceDesires: string[]; // What the audience wants
}

export const DEFAULT_GUARDRAILS: BrandGuardrails = {
  voiceTone: 'friendly and authentic',
  voicePersonality: ['relatable', 'honest', 'enthusiastic'],
  requiredPhrases: [],
  requiredHashtags: [],
  callToAction: 'Link in bio',
  forbiddenWords: [],
  forbiddenTopics: [],
  competitorMentions: [],
  visualStyle: 'clean and modern',
  colorPreferences: [],
  avoidColors: [],
  maxClaimsPerVideo: 3,
  requireDisclaimer: false,
  disclaimerText: '',
  audienceDescription: '',
  audiencePainPoints: [],
  audienceDesires: [],
};

// Common forbidden words for advertising
export const COMMON_FORBIDDEN_WORDS = [
  'guarantee',
  'guaranteed',
  'miracle',
  'cure',
  'instant results',
  'risk-free',
  '100% effective',
  'no side effects',
  'doctor approved',
  'clinically proven', // unless actually proven
];

// Validate content against guardrails
export function validateContent(
  content: string,
  guardrails: BrandGuardrails
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  const contentLower = content.toLowerCase();

  // Check forbidden words
  for (const word of guardrails.forbiddenWords) {
    if (contentLower.includes(word.toLowerCase())) {
      issues.push(`Contains forbidden word: "${word}"`);
    }
  }

  // Check competitor mentions
  for (const competitor of guardrails.competitorMentions) {
    if (contentLower.includes(competitor.toLowerCase())) {
      issues.push(`Mentions competitor: "${competitor}"`);
    }
  }

  // Check required phrases (warning, not error)
  const missingPhrases = guardrails.requiredPhrases.filter(
    (phrase) => !contentLower.includes(phrase.toLowerCase())
  );
  if (missingPhrases.length > 0) {
    issues.push(`Missing required phrases: ${missingPhrases.join(', ')}`);
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

// Build guardrails instruction block for AI prompts
export function buildGuardrailsPrompt(guardrails: BrandGuardrails): string {
  const sections: string[] = [];

  // Voice instructions
  if (guardrails.voiceTone || guardrails.voicePersonality.length > 0) {
    sections.push(`
BRAND VOICE:
- Tone: ${guardrails.voiceTone || 'authentic and relatable'}
- Personality traits: ${guardrails.voicePersonality.join(', ') || 'friendly, honest'}
`);
  }

  // Required elements
  if (guardrails.requiredPhrases.length > 0 || guardrails.callToAction) {
    sections.push(`
REQUIRED ELEMENTS:
${guardrails.requiredPhrases.length > 0 ? `- Must include phrases: ${guardrails.requiredPhrases.join(', ')}` : ''}
${guardrails.callToAction ? `- Call to action: "${guardrails.callToAction}"` : ''}
`);
  }

  // Forbidden elements
  if (
    guardrails.forbiddenWords.length > 0 ||
    guardrails.forbiddenTopics.length > 0 ||
    guardrails.competitorMentions.length > 0
  ) {
    sections.push(`
NEVER USE:
${guardrails.forbiddenWords.length > 0 ? `- Forbidden words: ${guardrails.forbiddenWords.join(', ')}` : ''}
${guardrails.forbiddenTopics.length > 0 ? `- Avoid topics: ${guardrails.forbiddenTopics.join(', ')}` : ''}
${guardrails.competitorMentions.length > 0 ? `- Never mention: ${guardrails.competitorMentions.join(', ')}` : ''}
`);
  }

  // Visual style
  if (guardrails.visualStyle) {
    sections.push(`
VISUAL STYLE:
- Style: ${guardrails.visualStyle}
${guardrails.colorPreferences.length > 0 ? `- Preferred colors: ${guardrails.colorPreferences.join(', ')}` : ''}
`);
  }

  // Audience
  if (
    guardrails.audienceDescription ||
    guardrails.audiencePainPoints.length > 0
  ) {
    sections.push(`
TARGET AUDIENCE:
${guardrails.audienceDescription ? `- Description: ${guardrails.audienceDescription}` : ''}
${guardrails.audiencePainPoints.length > 0 ? `- Pain points: ${guardrails.audiencePainPoints.join(', ')}` : ''}
${guardrails.audienceDesires.length > 0 ? `- Desires: ${guardrails.audienceDesires.join(', ')}` : ''}
`);
  }

  // Content rules
  if (guardrails.maxClaimsPerVideo || guardrails.requireDisclaimer) {
    sections.push(`
CONTENT RULES:
${guardrails.maxClaimsPerVideo ? `- Maximum ${guardrails.maxClaimsPerVideo} product claims per video` : ''}
${guardrails.requireDisclaimer ? `- Include disclaimer: "${guardrails.disclaimerText}"` : ''}
`);
  }

  if (sections.length === 0) {
    return '';
  }

  return `
=== BRAND GUARDRAILS ===
${sections.join('\n').trim()}
========================
`.trim();
}

// Build video prompt guardrails (visual-focused)
export function buildVideoGuardrailsPrompt(guardrails: BrandGuardrails): string {
  const parts: string[] = [];

  if (guardrails.visualStyle) {
    parts.push(`Visual style: ${guardrails.visualStyle}`);
  }

  if (guardrails.colorPreferences.length > 0) {
    parts.push(`Color palette: ${guardrails.colorPreferences.join(', ')}`);
  }

  if (guardrails.avoidColors.length > 0) {
    parts.push(`Avoid colors: ${guardrails.avoidColors.join(', ')}`);
  }

  if (guardrails.voiceTone) {
    parts.push(`Character energy: ${guardrails.voiceTone}`);
  }

  return parts.length > 0 ? parts.join('. ') + '.' : '';
}

// Merge partial guardrails with defaults
export function mergeGuardrails(
  partial: Partial<BrandGuardrails>
): BrandGuardrails {
  return {
    ...DEFAULT_GUARDRAILS,
    ...partial,
    voicePersonality: partial.voicePersonality?.length
      ? partial.voicePersonality
      : DEFAULT_GUARDRAILS.voicePersonality,
    requiredPhrases: partial.requiredPhrases || DEFAULT_GUARDRAILS.requiredPhrases,
    requiredHashtags: partial.requiredHashtags || DEFAULT_GUARDRAILS.requiredHashtags,
    forbiddenWords: partial.forbiddenWords || DEFAULT_GUARDRAILS.forbiddenWords,
    forbiddenTopics: partial.forbiddenTopics || DEFAULT_GUARDRAILS.forbiddenTopics,
    competitorMentions: partial.competitorMentions || DEFAULT_GUARDRAILS.competitorMentions,
    colorPreferences: partial.colorPreferences || DEFAULT_GUARDRAILS.colorPreferences,
    avoidColors: partial.avoidColors || DEFAULT_GUARDRAILS.avoidColors,
    audiencePainPoints: partial.audiencePainPoints || DEFAULT_GUARDRAILS.audiencePainPoints,
    audienceDesires: partial.audienceDesires || DEFAULT_GUARDRAILS.audienceDesires,
  };
}

// Convert from campaign brief to guardrails
export function campaignBriefToGuardrails(brief: {
  tone_of_voice?: string;
  target_audience?: string;
  brand_colors?: string[];
  unique_value_proposition?: string;
}): Partial<BrandGuardrails> {
  return {
    voiceTone: brief.tone_of_voice || undefined,
    audienceDescription: brief.target_audience || undefined,
    colorPreferences: brief.brand_colors || [],
    requiredPhrases: brief.unique_value_proposition
      ? [brief.unique_value_proposition]
      : [],
  };
}
