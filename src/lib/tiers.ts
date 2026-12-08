/* ─── BYOK Tier System — Single Source of Truth ─────────── */

export type TierId = 'free' | 'starter' | 'pro' | 'scale';

export type FeatureFlag =
  | 'customCharacters'
  | 'voiceCloning'
  | 'workflows'
  | 'advancedWorkflows'
  | 'autoPosting'
  | 'scheduledPosting'
  | 'researchScrapers'
  | 'mcpAccess'
  | 'customModelEndpoints'
  | 'webhooks'
  | 'whiteLabelExports'
  | 'autoGeneration'
  | 'autoApproval'
  | 'characterBible';

export interface TierConfig {
  id: TierId;
  name: string;
  tagline: string;
  subhead: string;
  priceMonthly: number;
  priceAnnual: number;
  /** 0 = unlimited */
  videoGensPerDay: number;
  /** 0 = unlimited */
  imageGensPerDay: number;
  batchSize: number;
  campaigns: number;
  seats: number;
  features: FeatureFlag[];
  watermarked: boolean;
}

export const TIERS: Record<TierId, TierConfig> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Try it out',
    subhead: 'Get started with limited generations. Bring your own AI keys.',
    priceMonthly: 0,
    priceAnnual: 0,
    videoGensPerDay: 3,
    imageGensPerDay: 5,
    batchSize: 1,
    campaigns: 1,
    seats: 1,
    features: [],
    watermarked: true,
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    tagline: 'Create content',
    subhead: 'Unlimited generations with your own AI keys. All core features unlocked.',
    priceMonthly: 29,
    priceAnnual: 276,
    videoGensPerDay: 0, // unlimited
    imageGensPerDay: 0,
    batchSize: 10,
    campaigns: 5,
    seats: 1,
    features: [
      'scheduledPosting',
      'autoGeneration',
    ],
    watermarked: false,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'Create at scale',
    subhead: 'Full power: custom characters, voice cloning, workflows, MCP, and research tools.',
    priceMonthly: 69,
    priceAnnual: 636,
    videoGensPerDay: 0,
    imageGensPerDay: 0,
    batchSize: 50,
    campaigns: 25,
    seats: 3,
    features: [
      'customCharacters',
      'voiceCloning',
      'workflows',
      'autoPosting',
      'scheduledPosting',
      'researchScrapers',
      'mcpAccess',
      'autoGeneration',
      'autoApproval',
      'characterBible',
    ],
    watermarked: false,
  },
  scale: {
    id: 'scale',
    name: 'Scale',
    tagline: 'Create at volume',
    subhead: 'Everything in Pro, plus white-label exports, webhooks, advanced workflows, and 10 seats.',
    priceMonthly: 149,
    priceAnnual: 1428,
    videoGensPerDay: 0,
    imageGensPerDay: 0,
    batchSize: 200,
    campaigns: 0, // unlimited
    seats: 10,
    features: [
      'customCharacters',
      'voiceCloning',
      'workflows',
      'advancedWorkflows',
      'autoPosting',
      'scheduledPosting',
      'researchScrapers',
      'mcpAccess',
      'customModelEndpoints',
      'webhooks',
      'whiteLabelExports',
      'autoGeneration',
      'autoApproval',
      'characterBible',
    ],
    watermarked: false,
  },
} as const;

/** Ordered list for display (pricing grids, comparisons) */
export const TIER_ORDER: TierId[] = ['free', 'starter', 'pro', 'scale'];

/**
 * Billing is optional. It is ON only when Stripe is configured
 * (STRIPE_SECRET_KEY on the server, exposed to the browser as
 * NEXT_PUBLIC_BILLING_ENABLED by next.config.ts). When billing is OFF,
 * every workspace gets the self-hosted tier: no limits, no watermark,
 * every feature enabled.
 */
export function isBillingEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_BILLING_ENABLED === 'true') return true;
  if (typeof window === 'undefined') return (process.env.STRIPE_SECRET_KEY ?? '').trim() !== '';
  return false;
}

export const SELF_HOSTED_TIER: TierConfig = {
  ...TIERS.scale,
  name: 'Self-hosted',
  tagline: 'No limits',
  subhead: 'Billing is turned off. All features are enabled.',
  priceMonthly: 0,
  priceAnnual: 0,
  batchSize: 200,
  campaigns: 0,
  seats: 1000,
  watermarked: false,
};

/** Get tier config by ID, defaults to free. Returns SELF_HOSTED_TIER when billing is off. */
export function getTier(tierId: string | null | undefined): TierConfig {
  if (!isBillingEnabled()) return SELF_HOSTED_TIER;
  return TIERS[(tierId as TierId)] ?? TIERS.free;
}

/** Check whether a tier has a specific feature */
export function tierHasFeature(tierId: string | null | undefined, feature: FeatureFlag): boolean {
  return getTier(tierId).features.includes(feature);
}

/** Human-readable feature labels for upgrade prompts */
export const FEATURE_LABELS: Record<FeatureFlag, string> = {
  customCharacters: 'Custom AI Characters',
  voiceCloning: 'Voice Cloning',
  workflows: 'Visual Workflows',
  advancedWorkflows: 'Advanced Workflows',
  autoPosting: 'Auto-Posting',
  scheduledPosting: 'Scheduled Posting',
  researchScrapers: 'Research Scrapers',
  mcpAccess: 'MCP Access (Claude Desktop)',
  customModelEndpoints: 'Custom Model Endpoints',
  webhooks: 'Webhooks',
  whiteLabelExports: 'White-Label Exports',
  autoGeneration: 'Auto Generation',
  autoApproval: 'Auto Approval',
  characterBible: 'Character Bible',
};

/** Minimum tier required for each feature — used in upgrade prompts */
export const FEATURE_MIN_TIER: Record<FeatureFlag, TierId> = {
  customCharacters: 'pro',
  voiceCloning: 'pro',
  workflows: 'pro',
  advancedWorkflows: 'scale',
  autoPosting: 'pro',
  scheduledPosting: 'starter',
  researchScrapers: 'pro',
  mcpAccess: 'pro',
  customModelEndpoints: 'scale',
  webhooks: 'scale',
  whiteLabelExports: 'scale',
  autoGeneration: 'starter',
  autoApproval: 'pro',
  characterBible: 'pro',
};

/** Landing page pricing display data */
export const PRICING_DISPLAY: {
  id: TierId;
  name: string;
  priceMonthly: number;
  priceAnnual: number;
  tagline: string;
  subhead: string;
  popular?: boolean;
  features: string[];
}[] = [
  {
    id: 'free',
    name: 'Free',
    priceMonthly: 0,
    priceAnnual: 0,
    tagline: 'Try it out',
    subhead: 'Get started with limited generations. Bring your own AI keys.',
    features: [
      '3 video generations/day',
      '5 image generations/day',
      '30+ AI models',
      'Basic script engine',
      'Export & download',
      'Watermarked outputs',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 29,
    priceAnnual: 276,
    tagline: 'Create content',
    subhead: 'Unlimited generations with your own AI keys. All core features unlocked.',
    features: [
      'Unlimited video & image generations',
      '30+ AI models',
      'Script engine (15 variations)',
      'Scheduled posting',
      'No watermarks',
      'Batch up to 10',
      'Commercial license',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 69,
    priceAnnual: 636,
    tagline: 'Create at scale',
    subhead: 'Full power: custom characters, workflows, voice cloning, MCP, and research tools.',
    popular: true,
    features: [
      'Everything in Starter, plus:',
      'Custom AI characters & bible',
      'Voice cloning',
      'Visual workflow builder',
      'Content scrapers (Meta, TikTok, IG, YouTube)',
      'MCP access (Claude Desktop)',
      'Auto-posting & approval',
      'Batch up to 50',
      '3 team seats',
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    priceMonthly: 149,
    priceAnnual: 1428,
    tagline: 'Create at volume',
    subhead: 'Everything in Pro, plus white-label exports, webhooks, and 10 seats.',
    features: [
      'Everything in Pro, plus:',
      'Advanced workflows',
      'White-label exports',
      'Webhooks & custom endpoints',
      'Batch up to 200',
      '10 team seats',
    ],
  },
];
