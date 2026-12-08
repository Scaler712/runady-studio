/* ─── BYOK Provider Registry ────────────────────────────── */

export type ProviderCategory = 'ai-text' | 'video' | 'audio-voice' | 'image-processing' | 'research';

export interface ProviderConfig {
  id: string;
  name: string;
  /** Column in user_api_keys table (without _key suffix) */
  keyField: string;
  category: ProviderCategory;
  description: string;
  signupUrl: string;
  features: string[];
  /** Step-by-step tutorial for getting the API key */
  tutorial: {
    steps: string[];
    keyFormat?: string;
    freeInfo?: string;
  };
}

export const PROVIDER_CATEGORIES: { id: ProviderCategory; label: string }[] = [
  { id: 'ai-text', label: 'AI & Text' },
  { id: 'video', label: 'Video' },
  { id: 'audio-voice', label: 'Audio & Voice' },
  { id: 'image-processing', label: 'Image & Processing' },
  { id: 'research', label: 'Research' },
];

export const PROVIDERS: ProviderConfig[] = [
  // AI & Text
  {
    id: 'openai',
    name: 'OpenAI',
    keyField: 'openai',
    category: 'ai-text',
    description: 'GPT-4o for scripts, analysis, and image generation',
    signupUrl: 'https://platform.openai.com/api-keys',
    features: ['Script generation', 'Product analysis', 'Audience suggestions', 'GPT Image 1'],
    tutorial: {
      steps: [
        'Go to platform.openai.com and sign in (or create an account)',
        'Click your profile icon → "API keys" in the left sidebar',
        'Click "+ Create new secret key"',
        'Name it (e.g. "Runady") and click "Create secret key"',
        'Copy the key immediately — it won\'t be shown again',
      ],
      keyFormat: 'Starts with sk-...',
      freeInfo: 'New accounts get $5 in free credits. Pay-as-you-go after that.',
    },
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    keyField: 'anthropic',
    category: 'ai-text',
    description: 'Claude for advanced script writing and analysis',
    signupUrl: 'https://console.anthropic.com/settings/keys',
    features: ['Script generation (Claude Sonnet)', 'Hook generation'],
    tutorial: {
      steps: [
        'Go to console.anthropic.com and sign in (or create an account)',
        'Navigate to Settings → API Keys',
        'Click "Create Key"',
        'Name it (e.g. "Runady") and click "Create Key"',
        'Copy the key — it starts with sk-ant-...',
      ],
      keyFormat: 'Starts with sk-ant-...',
      freeInfo: 'New accounts get $5 in free credits. Pay-as-you-go after that.',
    },
  },

  // Video
  {
    id: 'kie',
    name: 'KIE.ai (Kling)',
    keyField: 'kie',
    category: 'video',
    description: 'Kling 2.x/3.0 video generation and image-to-video',
    signupUrl: 'https://kieai.com/dashboard',
    features: ['Kling 3.0', 'Kling 2.6', 'Kling 2.5 Turbo', 'Image-to-video'],
    tutorial: {
      steps: [
        'Go to kieai.com and create an account',
        'Navigate to your Dashboard',
        'Find your API key in the account settings or API section',
        'Copy the API key',
      ],
      freeInfo: 'KIE.ai offers pay-as-you-go pricing for Kling models.',
    },
  },

  {
    id: 'piapi',
    name: 'PiAPI',
    keyField: 'piapi',
    category: 'video',
    description: 'Seedance 2 / 2 Fast video generation (Bytedance via PiAPI)',
    signupUrl: 'https://piapi.ai/workspace/key',
    features: ['Seedance 2', 'Seedance 2 Fast', 'Image-to-video', 'Audio reference'],
    tutorial: {
      steps: [
        'Go to piapi.ai and sign in (or create an account)',
        'Open your Workspace → API Keys',
        'Click "Create API Key"',
        'Copy the key — it is required as the X-API-Key header on every request',
      ],
      keyFormat: 'A long alphanumeric string',
      freeInfo: 'Pay-as-you-go. Seedance 2: $0.10/sec, Seedance 2 Fast: $0.08/sec.',
    },
  },

  // Audio & Voice
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    keyField: 'elevenlabs',
    category: 'audio-voice',
    description: 'Premium text-to-speech and voice cloning',
    signupUrl: 'https://elevenlabs.io/app/settings/api-keys',
    features: ['Flash v2.5 TTS', 'Multilingual TTS', 'Voice cloning'],
    tutorial: {
      steps: [
        'Go to elevenlabs.io and sign in (or create an account)',
        'Click your profile icon → "Profile + API key"',
        'Your API key is displayed — click the eye icon to reveal it',
        'Click "Copy" to copy the key',
      ],
      keyFormat: 'A long alphanumeric string',
      freeInfo: 'Free tier includes 10,000 characters/month. Paid plans from $5/mo.',
    },
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    keyField: 'minimax',
    category: 'audio-voice',
    description: 'Cost-effective text-to-speech',
    signupUrl: 'https://www.minimax.chat/platform',
    features: ['MiniMax TTS'],
    tutorial: {
      steps: [
        'Go to minimax.chat/platform and sign up',
        'Navigate to the API section',
        'Generate a new API key',
        'Copy the key',
      ],
      freeInfo: 'Offers free credits on signup.',
    },
  },
  {
    id: 'replicate',
    name: 'Replicate',
    keyField: 'replicate',
    category: 'audio-voice',
    description: 'Kokoro TTS and open-source model hosting',
    signupUrl: 'https://replicate.com/account/api-tokens',
    features: ['Kokoro TTS', 'Open-source models'],
    tutorial: {
      steps: [
        'Go to replicate.com and sign in with GitHub',
        'Click your avatar → "API tokens"',
        'Click "Create token"',
        'Name it and copy the token',
      ],
      keyFormat: 'Starts with r8_...',
      freeInfo: 'Free tier includes limited predictions. Pay-as-you-go pricing.',
    },
  },

  // Image & Processing
  {
    id: 'fal',
    name: 'FAL.ai',
    keyField: 'fal',
    category: 'image-processing',
    description: 'FLUX, Recraft, Seedream, OmniHuman, and Veo models',
    signupUrl: 'https://fal.ai/dashboard/keys',
    features: ['FLUX Schnell', 'Recraft 4', 'Seedream 5', 'OmniHuman 1.5', 'Veo 3.1', 'Hailuo', 'Seedance'],
    tutorial: {
      steps: [
        'Go to fal.ai and sign in (or create an account)',
        'Click "Dashboard" → "Keys" in the sidebar',
        'Click "Create Key"',
        'Copy the key — it starts with a long string',
      ],
      freeInfo: 'New accounts get $10 in free credits. Pay-as-you-go after that.',
    },
  },
  {
    id: 'wavespeed',
    name: 'WaveSpeed',
    keyField: 'wavespeed',
    category: 'image-processing',
    description: 'Image upscaling (2K/4K/8K), Z-Image Turbo, background removal',
    signupUrl: 'https://wavespeed.ai/accesskey',
    features: ['Upscaler (WaveSpeed Ultimate)', 'Z-Image Turbo', 'Background removal'],
    tutorial: {
      steps: [
        'Go to wavespeed.ai and sign in (or create an account)',
        'Open the API keys page (Access Keys)',
        'Create a new key',
        'Copy the key and paste it here',
      ],
      freeInfo: 'Pay-as-you-go pricing.',
    },
  },
  {
    id: 'mirage',
    name: 'Mirage',
    keyField: 'mirage',
    category: 'image-processing',
    description: 'AI-powered video captions',
    signupUrl: 'https://mirage.dev/dashboard',
    features: ['Video captions'],
    tutorial: {
      steps: [
        'Go to mirage.dev and create an account',
        'Open your Dashboard',
        'Navigate to API section',
        'Copy your API key',
      ],
      freeInfo: 'Pay-as-you-go pricing.',
    },
  },

  // Research
  {
    id: 'apify',
    name: 'Apify',
    keyField: 'apify',
    category: 'research',
    description: 'Web scraping for competitor research and content analysis',
    signupUrl: 'https://console.apify.com/account/integrations',
    features: ['Instagram scraping', 'TikTok scraping', 'YouTube scraping', 'Meta Ad Library'],
    tutorial: {
      steps: [
        'Go to console.apify.com and sign in (or create an account)',
        'Click Settings → Integrations in the left sidebar',
        'Under "Personal API tokens", click "+ Create token"',
        'Name it (e.g. "Runady") and copy the token',
      ],
      freeInfo: 'Free tier includes $5/month in usage credits.',
    },
  },
];

/** Get providers grouped by category */
export function getProvidersByCategory(): Map<ProviderCategory, ProviderConfig[]> {
  const map = new Map<ProviderCategory, ProviderConfig[]>();
  for (const cat of PROVIDER_CATEGORIES) {
    map.set(cat.id, PROVIDERS.filter((p) => p.category === cat.id));
  }
  return map;
}

/** Get a single provider by ID */
export function getProvider(id: string): ProviderConfig | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

/** All valid key fields */
export const ALL_KEY_FIELDS = PROVIDERS.map((p) => p.keyField);
