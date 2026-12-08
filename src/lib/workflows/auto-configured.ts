import type {
  WorkflowNodeType,
  WorkflowNodeConfig,
  MediaNodeConfig,
  LLMNodeConfig,
  ImageGenerationNodeConfig,
  VideoGenerationNodeConfig,
  AudioGenerationNodeConfig,
  SmartAdsGeneratorNodeConfig,
  ContentReferenceNodeConfig,
  YouTubeScraperNodeConfig,
  TikTokScraperNodeConfig,
  InstagramScraperNodeConfig,
  WebScraperNodeConfig,
  InfluencerNodeConfig,
  InfluencerSwapNodeConfig,
  AgentNodeConfig,
} from './types';

/**
 * Auto-compute whether a node is "configured" based on its type and config.
 * Used to show/hide the green dot on nodes — no manual toggle needed.
 */
export function computeIsConfigured(
  type: WorkflowNodeType,
  config: WorkflowNodeConfig,
): boolean {
  switch (type) {
    case 'runner':
      return true;

    case 'media':
      return (config as MediaNodeConfig).mediaItems.length > 0;

    case 'llm': {
      const c = config as LLMNodeConfig;
      return c.promptFromInput || !!c.userPrompt.trim();
    }

    case 'image_generation': {
      const c = config as ImageGenerationNodeConfig;
      return c.promptFromInput || c.imageFromInput || !!c.prompt.trim();
    }

    case 'video_generation': {
      const vc = config as VideoGenerationNodeConfig;
      return vc.promptFromInput || !!vc.prompt.trim();
    }

    case 'audio_generation': {
      const c = config as AudioGenerationNodeConfig;
      return c.textFromInput || !!c.textTemplate.trim();
    }

    case 'lipsync':
      return true;

    case 'export':
      return true;

    case 'upscaler':
      return true;

    case 'face_swap':
      return true;

    case 'smart_ads_generator': {
      const c = config as SmartAdsGeneratorNodeConfig;
      const hasSource =
        (c.sourceMode === 'url' && !!c.productUrl) ||
        (c.sourceMode === 'manual' && !!c.productDescription);
      const hasAngles = (c.angleIds?.length || 0) > 0;
      const hasStyles = (c.styleIds?.length || 0) > 0;
      return hasSource && hasAngles && hasStyles;
    }

    case 'content_reference':
      return !!(config as ContentReferenceNodeConfig).url.trim();

    case 'youtube_scraper':
      return !!(config as YouTubeScraperNodeConfig).url.trim();

    case 'tiktok_scraper':
      return !!(config as TikTokScraperNodeConfig).url.trim();

    case 'instagram_scraper':
      return !!(config as InstagramScraperNodeConfig).url.trim();

    case 'web_scraper':
      return !!(config as WebScraperNodeConfig).url.trim();

    case 'text_note':
      return true;

    case 'chat':
      return true;

    case 'file':
      return !!(config as import('./types').FileNodeConfig).fileName;

    case 'script_generator':
      return true; // Has default text, always runnable

    case 'influencer': {
      const c = config as InfluencerNodeConfig;
      return !!(c.characterId || c.promptFromInput);
    }

    case 'panel':
      return true; // Grouping node, always configured

    case 'video_clone':
      return true; // Needs video input connection, config is optional

    case 'video_remake':
      return true; // Needs video input connection, config is optional

    case 'influencer_swap': {
      const c = config as InfluencerSwapNodeConfig;
      return (c.profiles?.length > 0) || (c.manualReferenceImages?.length > 0);
    }

    case 'loop':
      return true; // Always has valid default config

    case 'agent': {
      const c = config as AgentNodeConfig;
      return !!(c.goal?.trim() || c.goalFromInput);
    }

    case 'video_extend':
      return true; // Needs video input, config is optional

    case 'mirage':
      return true; // All modes have default config values

    case 'text_splitter':
      return true; // Always has valid default config

    case 'ugc_generator': {
      const c = config as import('./types').UgcGeneratorNodeConfig;
      return !!(c.actorImageUrl && c.voiceId && (c.script.trim() || c.scriptFromInput));
    }

    case 'assembly':
      return true; // Accepts any connected videos, always ready

    case 'audio_video_merge':
      return true; // Needs video + audio inputs, config is optional

    case 'voice_isolate':
      return true; // Needs media input, config is optional

    case 'voice_clone': {
      const c = config as import('./types').VoiceCloneNodeConfig;
      return !!c.voiceName.trim();
    }

    case 'image_deconstruction': {
      const c = config as import('./types').ImageDeconstructionNodeConfig;
      // Configured once an image is available (uploaded, remote URL, or coming from upstream)
      return c.imageFromInput || !!c.imageDataUrl || !!c.imageUrl;
    }

    default:
      return false;
  }
}
