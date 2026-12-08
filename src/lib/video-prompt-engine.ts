/**
 * Video Prompt Engine for AI Video Generation
 *
 * Generates optimized video prompts for AI video generation platforms
 * (Veo, Kling, Runway, Pika). Integrates character presets, settings,
 * lighting, and camera work with anti-artifact rules.
 */

import {
  CHARACTER_PRESETS,
  buildCharacterPrompt,
  buildCharacterPromptFromPillars,
  getCharacterById,
  type CharacterPreset,
} from './knowledge/characters';
import {
  SETTING_PRESETS,
  LIGHTING_PRESETS,
  CAMERA_PRESETS,
  ENERGY_LEVELS,
  getSettingById,
  getLightingById,
  getCameraById,
  getRecommendedCombo,
  getEnergyLevel,
  type SettingPreset,
  type LightingPreset,
  type CameraPreset,
  type EnergyLevel,
} from './knowledge/settings';
import { CopywritingEngine, type CopywritingContext } from './copywriting-engine';
import Anthropic from '@anthropic-ai/sdk';

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface CustomCharacter {
  faceShape?: string;
  eyes?: string;
  nose?: string;
  mouthLips?: string;
  skin?: string;
  hair?: string;
  ageBuild?: string;
  distinctiveFeatures?: string[];
  overallImpression?: string[];
}

export interface ProductContext {
  name: string;
  description?: string;
}

export interface VideoPromptConfig {
  // Content
  script: string;
  hookText?: string;

  // Character (either preset or custom pillars)
  characterId?: string;
  customCharacter?: CustomCharacter;
  characterMention?: string; // @username for character consistency

  // Environment
  settingId?: string;
  lightingId?: string;
  customSetting?: string;

  // Camera
  cameraPresetId?: string;
  cameraMovement?: string;

  // Timing
  duration: number; // 5, 10, 15, 20, 25 seconds
  energyLevel: number; // 1-10

  // Technical
  aspectRatio: '9:16' | '16:9' | '1:1';
  quality?: 'standard' | 'high' | 'cinematic';

  // Options
  includeStoryboard?: boolean;
  includeAntiArtifactRules?: boolean;
  targetModel?: 'veo' | 'kling' | 'runway' | 'pika';

  // Product context
  product?: ProductContext;
}

export interface StoryboardFrame {
  timestamp: string;
  action: string;
  dialogue: string;
  cameraNote: string;
  expression: string;
}

export interface VideoPromptMetadata {
  duration: number;
  wordCount: number;
  estimatedRenderTime: string;
  targetModel: string;
}

export interface GeneratedVideoPrompt {
  prompt: string;
  structuredPrompt: {
    characterDescription: string;
    settingDescription: string;
    lightingDescription: string;
    action: string;
    cameraWork: string;
    technicalSpecs: string;
    safetyRules?: string;
  };
  storyboardSegments?: Array<{
    timestamp: string;
    action: string;
    dialogue?: string;
    cameraNote?: string;
  }>;
  storyboard?: StoryboardFrame[];
  metadata: VideoPromptMetadata;
  tips: string[];
  duration: number;
  wordCount: number;
}

export interface ActionBeat {
  timestamp: string;
  dialogue: string;
  suggestedAction: string;
}

export interface RecommendedSettings {
  settingId: string;
  lightingId: string;
  cameraPresetId: string;
  energyLevel: number;
}

// ============================================================================
// Anti-Artifact Rules
// ============================================================================

const ANTI_ARTIFACT_RULES = {
  hands: [
    'Hands stay visible and naturally posed throughout',
    'No sudden hand movements or rapid gestures',
    'Fingers remain distinct and separated',
    'Hands interact with objects naturally, not phasing through',
    'Keep hands in frame when speaking, resting position when not gesturing',
  ],
  face: [
    'Face remains consistent throughout the entire video',
    'No morphing, melting, or distortion effects on facial features',
    'Eye contact maintained with camera, natural blinks only',
    'Mouth movements sync naturally with dialogue',
    'Facial expressions transition smoothly, no sudden changes',
  ],
  body: [
    'Body proportions remain consistent',
    'No limb elongation or distortion',
    'Clothing stays consistent, no pattern shifts',
    'Hair remains consistent in style and position',
    'Natural body movement, no jittering or teleporting',
  ],
  transitions: [
    'Smooth transitions only, no jump cuts unless intentional',
    'No sudden scene changes or lighting shifts',
    'Background elements remain stable',
    'Objects in frame maintain consistent positions',
    'No flickering or rapid color changes',
  ],
  general: [
    'Maintain consistent lighting throughout',
    'No artifacts, glitches, or visual noise',
    'Keep resolution consistent across frames',
    'Natural motion blur on movements',
    'Realistic physics on all movements and interactions',
  ],
};

// ============================================================================
// Content Type Recommendations
// ============================================================================

const CONTENT_TYPE_RECOMMENDATIONS: Record<string, RecommendedSettings> = {
  testimonial: {
    settingId: 'living_room_conversational',
    lightingId: 'natural_window',
    cameraPresetId: 'testimonial_standard',
    energyLevel: 4,
  },
  skincare: {
    settingId: 'bathroom_skincare',
    lightingId: 'ring_light',
    cameraPresetId: 'testimonial_standard',
    energyLevel: 6,
  },
  morning_routine: {
    settingId: 'kitchen_morning',
    lightingId: 'natural_window',
    cameraPresetId: 'product_demo',
    energyLevel: 4,
  },
  fitness: {
    settingId: 'outdoor_lifestyle',
    lightingId: 'golden_hour',
    cameraPresetId: 'energetic_reveal',
    energyLevel: 8,
  },
  business: {
    settingId: 'home_office_professional',
    lightingId: 'natural_window',
    cameraPresetId: 'testimonial_standard',
    energyLevel: 4,
  },
  emotional_story: {
    settingId: 'bedroom_casual',
    lightingId: 'indoor_ambient',
    cameraPresetId: 'emotional_story',
    energyLevel: 1,
  },
  quick_tip: {
    settingId: 'car_onthego',
    lightingId: 'overcast_diffused',
    cameraPresetId: 'testimonial_standard',
    energyLevel: 6,
  },
  product_reveal: {
    settingId: 'living_room_conversational',
    lightingId: 'ring_light',
    cameraPresetId: 'energetic_reveal',
    energyLevel: 8,
  },
  tutorial: {
    settingId: 'kitchen_morning',
    lightingId: 'natural_window',
    cameraPresetId: 'product_demo',
    energyLevel: 6,
  },
  luxury: {
    settingId: 'living_room_conversational',
    lightingId: 'golden_hour',
    cameraPresetId: 'emotional_story',
    energyLevel: 4,
  },
  ugc_casual: {
    settingId: 'bedroom_casual',
    lightingId: 'indoor_ambient',
    cameraPresetId: 'testimonial_standard',
    energyLevel: 4,
  },
  high_energy: {
    settingId: 'outdoor_lifestyle',
    lightingId: 'golden_hour',
    cameraPresetId: 'energetic_reveal',
    energyLevel: 10,
  },
};

// ============================================================================
// Model-Specific Tips
// ============================================================================

const MODEL_TIPS: Record<string, string[]> = {
  veo: [
    'Veo excels at cinematic shots with natural camera movement',
    'Include specific camera directions for best results',
    'Native audio support — describe ambient sounds and dialogue tone',
    'Strong with photorealism, detailed lighting cues help',
    'Best for clips up to 8 seconds',
  ],
  kling: [
    'Kling handles motion well - feel free to use more dynamic camera movements',
    'Specify lighting carefully for consistent exposure',
    'Works well with longer continuous shots',
    'Character consistency may vary - use detailed descriptions',
  ],
  runway: [
    'Runway Gen-3 Alpha handles stylization well',
    'Keep prompts concise but descriptive',
    'Camera movements are well-supported',
    'Best for shorter clips (5-10 seconds)',
  ],
  pika: [
    'Pika excels at stylized and creative content',
    'Use clear, simple prompts',
    'Good for quick iterations',
    'Character consistency is limited',
  ],
};

const RENDER_TIME_ESTIMATES: Record<number, string> = {
  5: '30-60 seconds',
  10: '1-2 minutes',
  15: '2-3 minutes',
  20: '3-5 minutes',
  25: '4-6 minutes',
};

// ============================================================================
// VideoPromptEngine Class
// ============================================================================

export class VideoPromptEngine {
  private anthropic: Anthropic;
  private copywritingEngine: CopywritingEngine;
  private model = 'claude-sonnet-4-20250514';

  constructor(anthropicApiKey?: string) {
    const apiKey = anthropicApiKey;
    this.anthropic = new Anthropic({
      apiKey,
    });
    this.copywritingEngine = new CopywritingEngine(apiKey);
  }

  // ==========================================================================
  // Main Method - Generate Complete Video Prompt
  // ==========================================================================

  /**
   * Generate a complete video prompt optimized for AI video generation
   */
  async generateVideoPrompt(config: VideoPromptConfig): Promise<GeneratedVideoPrompt> {
    const targetModel = config.targetModel || 'veo';

    // Build all components
    const characterDescription = this.buildCharacterDescription(config);
    const environmentDescription = this.buildEnvironmentDescription(config);
    const cameraInstructions = this.buildCameraInstructions(config);
    const actionBeats = this.parseScriptToActions(config.script, config.duration);
    const technicalSpecs = this.buildTechnicalSpecs(config);

    // Get energy level details
    const energyDetails = getEnergyLevel(config.energyLevel);

    // Build action description from beats
    const actionDescription = this.buildActionDescription(actionBeats, energyDetails, config);

    // Build safety rules if requested
    const safetyRules = config.includeAntiArtifactRules ? this.getAntiArtifactRules() : undefined;

    // Assemble the structured prompt
    const structuredPrompt = {
      characterDescription,
      settingDescription: environmentDescription.setting,
      lightingDescription: environmentDescription.lighting,
      action: actionDescription,
      cameraWork: cameraInstructions,
      technicalSpecs,
      safetyRules,
    };

    // Generate storyboard segments
    const storyboardSegments = actionBeats.map((beat) => ({
      timestamp: beat.timestamp,
      action: beat.suggestedAction,
      dialogue: beat.dialogue,
      cameraNote: cameraInstructions,
    }));

    // Generate storyboard if requested
    let storyboard: StoryboardFrame[] | undefined;
    if (config.includeStoryboard) {
      storyboard = this.generateStoryboardSync(config.script, config.duration, config.energyLevel);
    }

    // Combine into final prompt
    let prompt = this.assemblePrompt(structuredPrompt, config);

    // Optimize for target model
    prompt = this.optimizeForModel(prompt, targetModel);

    // Calculate metadata
    const wordCount = prompt.split(/\s+/).length;
    const estimatedRenderTime = RENDER_TIME_ESTIMATES[config.duration] || '2-4 minutes';
    const tips = MODEL_TIPS[targetModel] || [];

    return {
      prompt,
      structuredPrompt,
      storyboardSegments,
      storyboard,
      metadata: {
        duration: config.duration,
        wordCount,
        estimatedRenderTime,
        targetModel,
      },
      tips,
      duration: config.duration,
      wordCount,
    };
  }

  /**
   * Static method for synchronous generation (for API route compatibility)
   */
  static generateVideoPrompt(config: VideoPromptConfig): GeneratedVideoPrompt {
    const engine = new VideoPromptEngine();
    const targetModel = config.targetModel || 'veo';

    // Build all components synchronously
    const characterDescription = engine.buildCharacterDescription(config);
    const environmentDescription = engine.buildEnvironmentDescription(config);
    const cameraInstructions = engine.buildCameraInstructions(config);
    const actionBeats = engine.parseScriptToActions(config.script, config.duration);
    const technicalSpecs = engine.buildTechnicalSpecs(config);
    const energyDetails = getEnergyLevel(config.energyLevel);
    const actionDescription = engine.buildActionDescription(actionBeats, energyDetails, config);
    const safetyRules = config.includeAntiArtifactRules ? engine.getAntiArtifactRules() : undefined;

    const structuredPrompt = {
      characterDescription,
      settingDescription: environmentDescription.setting,
      lightingDescription: environmentDescription.lighting,
      action: actionDescription,
      cameraWork: cameraInstructions,
      technicalSpecs,
      safetyRules,
    };

    const storyboardSegments = actionBeats.map((beat) => ({
      timestamp: beat.timestamp,
      action: beat.suggestedAction,
      dialogue: beat.dialogue,
      cameraNote: cameraInstructions,
    }));

    let storyboard: StoryboardFrame[] | undefined;
    if (config.includeStoryboard) {
      storyboard = engine.generateStoryboardSync(config.script, config.duration, config.energyLevel);
    }

    let prompt = engine.assemblePrompt(structuredPrompt, config);
    prompt = engine.optimizeForModel(prompt, targetModel);

    const wordCount = prompt.split(/\s+/).length;
    const estimatedRenderTime = RENDER_TIME_ESTIMATES[config.duration] || '2-4 minutes';
    const tips = MODEL_TIPS[targetModel] || [];

    return {
      prompt,
      structuredPrompt,
      storyboardSegments,
      storyboard,
      metadata: {
        duration: config.duration,
        wordCount,
        estimatedRenderTime,
        targetModel,
      },
      tips,
      duration: config.duration,
      wordCount,
    };
  }

  /**
   * Generate storyboard synchronously (without AI)
   */
  private generateStoryboardSync(script: string, duration: number, energyLevel: number): StoryboardFrame[] {
    const beats = this.parseScriptToActions(script, duration);

    return beats.map((beat, index) => {
      let expression = 'neutral engaged';
      if (index === 0) {
        expression = energyLevel > 6 ? 'bright, attention-grabbing' : 'warm, inviting';
      } else if (index === beats.length - 1) {
        expression = 'confident, call-to-action energy';
      } else if (index === Math.floor(beats.length / 2)) {
        expression = 'emphasizing key point';
      }

      return {
        timestamp: beat.timestamp,
        action: beat.suggestedAction,
        dialogue: beat.dialogue,
        cameraNote: index === 0 ? 'establish shot' : index === beats.length - 1 ? 'slight push for emphasis' : 'hold framing',
        expression,
      };
    });
  }

  // ==========================================================================
  // Character Description Methods
  // ==========================================================================

  /**
   * Generate character description from preset or custom pillars
   */
  buildCharacterDescription(config: VideoPromptConfig): string {
    // If character mention provided, use that for consistency
    if (config.characterMention) {
      return `Character: ${config.characterMention} (maintaining consistent appearance from reference)`;
    }

    // If character ID provided, get from presets
    if (config.characterId) {
      const character = getCharacterById(config.characterId);
      if (character) {
        const basePrompt = buildCharacterPrompt(character);
        return this.enhanceCharacterWithEnergy(basePrompt, config.energyLevel);
      }
    }

    // If custom character pillars provided, build from those
    if (config.customCharacter) {
      return this.buildCustomCharacterDescription(config.customCharacter, config.energyLevel);
    }

    // Default to a generic presenter description
    return this.getDefaultCharacterDescription(config.energyLevel);
  }

  /**
   * Build character description from custom pillars
   */
  private buildCustomCharacterDescription(
    custom: NonNullable<VideoPromptConfig['customCharacter']>,
    energyLevel: number
  ): string {
    const parts: string[] = [];

    if (custom.ageBuild) parts.push(custom.ageBuild);
    if (custom.skin) parts.push(`with ${custom.skin} skin`);
    if (custom.faceShape) parts.push(`${custom.faceShape} face shape`);
    if (custom.eyes) parts.push(`${custom.eyes} eyes`);
    if (custom.nose) parts.push(`${custom.nose} nose`);
    if (custom.mouthLips) parts.push(`${custom.mouthLips} lips`);
    if (custom.hair) parts.push(`${custom.hair} hair`);

    if (custom.distinctiveFeatures?.length) {
      parts.push(`Distinctive features: ${custom.distinctiveFeatures.join(', ')}`);
    }

    if (custom.overallImpression?.length) {
      parts.push(`Overall impression: ${custom.overallImpression.join(', ')}`);
    }

    const baseDescription = parts.join(', ');
    return this.enhanceCharacterWithEnergy(baseDescription, energyLevel);
  }

  /**
   * Enhance character description with energy-appropriate details
   */
  private enhanceCharacterWithEnergy(baseDescription: string, energyLevel: number): string {
    const energy = getEnergyLevel(energyLevel);
    if (!energy) return baseDescription;

    const energyEnhancements: string[] = [];

    // Add expression based on energy
    if (energyLevel <= 2) {
      energyEnhancements.push('calm and thoughtful expression');
      energyEnhancements.push('relaxed posture');
    } else if (energyLevel <= 5) {
      energyEnhancements.push('friendly and engaged expression');
      energyEnhancements.push('natural relaxed posture');
    } else if (energyLevel <= 7) {
      energyEnhancements.push('enthusiastic expression');
      energyEnhancements.push('slightly forward-leaning posture');
    } else {
      energyEnhancements.push('highly animated and excited expression');
      energyEnhancements.push('dynamic forward-leaning posture');
    }

    return `${baseDescription}. ${energyEnhancements.join(', ')}.`;
  }

  /**
   * Get default character description when none specified
   */
  private getDefaultCharacterDescription(energyLevel: number): string {
    const base =
      'A relatable presenter in their late 20s with natural appearance, casual but put-together styling, and authentic demeanor. Dressed in comfortable, stylish clothing appropriate for the setting.';
    return this.enhanceCharacterWithEnergy(base, energyLevel);
  }

  // ==========================================================================
  // Environment Description Methods
  // ==========================================================================

  /**
   * Generate setting + lighting description
   */
  buildEnvironmentDescription(config: VideoPromptConfig): {
    setting: string;
    lighting: string;
    combined: string;
  } {
    let settingDesc = '';
    let lightingDesc = '';

    // Get setting description
    if (config.customSetting) {
      settingDesc = config.customSetting;
    } else if (config.settingId) {
      const setting = getSettingById(config.settingId);
      if (setting) {
        settingDesc = setting.description;
      }
    }

    // Default setting if none specified
    if (!settingDesc) {
      settingDesc =
        'Clean, well-organized space with neutral background, good natural light from window, minimal distractions, authentic lived-in feel.';
    }

    // Get lighting description
    if (config.lightingId) {
      const lighting = getLightingById(config.lightingId);
      if (lighting) {
        lightingDesc = lighting.description;
      }
    }

    // Default lighting if none specified
    if (!lightingDesc) {
      lightingDesc =
        'Natural soft light creating gentle illumination, warm color temperature, soft shadows defining features without harsh contrast.';
    }

    // Enhance based on energy level
    const energyEnvironment = this.getEnergyEnvironmentModifiers(config.energyLevel);

    return {
      setting: settingDesc,
      lighting: lightingDesc,
      combined: `SETTING: ${settingDesc}\n\nLIGHTING: ${lightingDesc}\n\nATMOSPHERE: ${energyEnvironment}`,
    };
  }

  /**
   * Get environment modifiers based on energy level
   */
  private getEnergyEnvironmentModifiers(energyLevel: number): string {
    if (energyLevel <= 2) {
      return 'Calm, intimate atmosphere. Soft ambient sounds. Still environment. Peaceful and contemplative mood.';
    } else if (energyLevel <= 5) {
      return 'Comfortable, inviting atmosphere. Natural ambient feel. Relaxed but engaged environment.';
    } else if (energyLevel <= 7) {
      return 'Energetic, positive atmosphere. Bright and inviting. Dynamic but controlled environment.';
    } else {
      return 'High-energy, exciting atmosphere. Vibrant and dynamic. Fast-paced, action-oriented environment.';
    }
  }

  // ==========================================================================
  // Camera Instructions Methods
  // ==========================================================================

  /**
   * Generate camera work instructions
   */
  buildCameraInstructions(config: VideoPromptConfig): string {
    let cameraDesc = '';

    // Get camera preset if specified
    if (config.cameraPresetId) {
      const camera = getCameraById(config.cameraPresetId);
      if (camera) {
        cameraDesc = camera.description;
      }
    }

    // Add custom movement if specified
    if (config.cameraMovement) {
      cameraDesc = cameraDesc ? `${cameraDesc}. Additional: ${config.cameraMovement}` : config.cameraMovement;
    }

    // Default camera work if none specified
    if (!cameraDesc) {
      cameraDesc =
        'Medium close-up framing head and shoulders, eye-level angle, static camera with subtle handheld micro-movements for authenticity, subject centered with slight space above head.';
    }

    // Add aspect ratio specific framing
    const framingNotes = this.getFramingForAspectRatio(config.aspectRatio);

    return `${cameraDesc}\n\nFRAMING: ${framingNotes}`;
  }

  /**
   * Get framing notes for specific aspect ratio
   */
  private getFramingForAspectRatio(aspectRatio: '9:16' | '16:9' | '1:1'): string {
    switch (aspectRatio) {
      case '9:16':
        return 'Vertical mobile-first framing. Subject centered in frame with appropriate headroom. Optimize for full-screen phone viewing. Keep action in center two-thirds of frame.';
      case '16:9':
        return 'Horizontal widescreen framing. Rule of thirds positioning. Allow for text overlays in safe zones. Suitable for YouTube and web.';
      case '1:1':
        return 'Square framing. Subject centered. Compact composition with minimal dead space. Optimized for feed posts and flexible cropping.';
      default:
        return 'Standard framing with subject as focal point.';
    }
  }

  // ==========================================================================
  // Script Parsing Methods
  // ==========================================================================

  /**
   * Convert script to action beats with timing
   */
  parseScriptToActions(
    script: string,
    duration: number
  ): Array<{ timestamp: string; dialogue: string; suggestedAction: string }> {
    // Split script into sentences/segments
    const segments = script
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (segments.length === 0) {
      return [
        {
          timestamp: `0-${duration}s`,
          dialogue: script,
          suggestedAction: 'Presenter speaks naturally to camera',
        },
      ];
    }

    // Calculate time per segment
    const totalWords = script.split(/\s+/).length;
    const wordsPerSecond = totalWords / duration;
    const beats: ActionBeat[] = [];

    let currentTime = 0;
    segments.forEach((segment, index) => {
      const segmentWords = segment.split(/\s+/).length;
      const segmentDuration = Math.max(1, Math.round(segmentWords / wordsPerSecond));
      const endTime = Math.min(currentTime + segmentDuration, duration);

      // Determine appropriate action based on position and content
      let suggestedAction: string;
      if (index === 0) {
        suggestedAction = this.getHookAction(segment);
      } else if (index === segments.length - 1) {
        suggestedAction = this.getCtaAction(segment);
      } else {
        suggestedAction = this.getBodyAction(segment, index);
      }

      beats.push({
        timestamp: `${currentTime}-${endTime}s`,
        dialogue: segment,
        suggestedAction,
      });

      currentTime = endTime;
    });

    return beats;
  }

  /**
   * Get appropriate action for hook segment
   */
  private getHookAction(segment: string): string {
    const lowercaseSegment = segment.toLowerCase();

    if (lowercaseSegment.includes('stop') || lowercaseSegment.includes('wait')) {
      return 'Presenter looks directly at camera with urgent expression, slight forward lean, one hand up in stopping gesture';
    }
    if (lowercaseSegment.includes('?')) {
      return 'Presenter tilts head slightly with curious expression, eyebrows raised, engaging directly with viewer';
    }
    if (lowercaseSegment.includes('!')) {
      return 'Presenter shows excited expression, eyes wide, slight forward movement, animated opening gesture';
    }

    return 'Presenter makes direct eye contact with camera, natural opening expression, settling into comfortable speaking position';
  }

  /**
   * Get appropriate action for body segment
   */
  private getBodyAction(segment: string, index: number): string {
    const actions = [
      'Natural hand gestures while explaining, maintains eye contact',
      'Slight head tilt while making point, expressive eyebrows',
      'Shows product or demonstrates with hands, animated explanation',
      'Leans in slightly for emphasis, counting on fingers if listing',
      'Relaxed but engaged posture, nodding while speaking',
      'Open palm gestures indicating honesty, warm expression',
    ];

    return actions[index % actions.length];
  }

  /**
   * Get appropriate action for CTA segment
   */
  private getCtaAction(segment: string): string {
    const lowercaseSegment = segment.toLowerCase();

    if (lowercaseSegment.includes('link') || lowercaseSegment.includes('bio') || lowercaseSegment.includes('click')) {
      return 'Presenter points down/up indicating link location, confident closing expression, slight nod';
    }
    if (lowercaseSegment.includes('try') || lowercaseSegment.includes('get')) {
      return 'Presenter uses encouraging gesture, warm smile, slight forward lean for emphasis';
    }

    return 'Presenter delivers final message with conviction, direct eye contact, confident smile, slight nod';
  }

  // ==========================================================================
  // Storyboard Generation
  // ==========================================================================

  /**
   * Generate AI-enhanced storyboard from script
   */
  async generateStoryboard(
    script: string,
    duration: number,
    characterId?: string
  ): Promise<StoryboardFrame[]> {
    const character = characterId ? getCharacterById(characterId) : null;

    const systemPrompt = `You are an expert video director specializing in UGC-style social media ads.
Create detailed storyboard segments that feel authentic and engaging.

PRINCIPLES:
- Every segment should feel natural and unscripted
- Match physical actions to the emotional content of dialogue
- Include micro-expressions that add authenticity
- Camera notes should enhance but not distract from the message
- Transitions should feel organic`;

    const userPrompt = `Create a detailed storyboard for this ${duration}-second video ad script.

SCRIPT:
"${script}"

${character ? `CHARACTER: ${character.name} - ${character.overall_impression.join(', ')}` : 'CHARACTER: Relatable presenter with natural, authentic demeanor'}

For each segment, provide:
1. Timestamp (e.g., "0-3s")
2. Action (what the presenter is doing physically)
3. Dialogue (exact words spoken in that segment)
4. Camera Note (any camera movement or framing adjustments)
5. Expression (facial expression and energy)

OUTPUT FORMAT (JSON array):
[
  {
    "timestamp": "0-3s",
    "action": "...",
    "dialogue": "...",
    "cameraNote": "...",
    "expression": "..."
  }
]

Create ${Math.ceil(duration / 4)} to ${Math.ceil(duration / 3)} segments. Make it feel like authentic UGC content.`;

    try {
      const response = await this.anthropic.messages.create({
        model: this.model,
        max_tokens: 2000,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      });

      const responseText = response.content[0].type === 'text' ? response.content[0].text : '';

      // Parse JSON from response
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as StoryboardFrame[];
        return parsed;
      }

      // Fallback to basic parsing
      return this.parseScriptToActions(script, duration).map((beat) => ({
        timestamp: beat.timestamp,
        action: beat.suggestedAction,
        dialogue: beat.dialogue,
        cameraNote: 'Standard framing, slight handheld movement',
        expression: 'Natural, engaged expression',
      }));
    } catch {
      // Fallback to basic parsing if AI fails
      return this.parseScriptToActions(script, duration).map((beat) => ({
        timestamp: beat.timestamp,
        action: beat.suggestedAction,
        dialogue: beat.dialogue,
        cameraNote: 'Standard framing, slight handheld movement',
        expression: 'Natural, engaged expression',
      }));
    }
  }

  // ==========================================================================
  // Anti-Artifact Rules
  // ==========================================================================

  /**
   * Get anti-artifact rules for video generation
   */
  getAntiArtifactRules(): string {
    const rules: string[] = [
      '=== SAFETY RULES TO PREVENT ARTIFACTS ===',
      '',
      'HANDS:',
      ...ANTI_ARTIFACT_RULES.hands.map((r) => `- ${r}`),
      '',
      'FACE:',
      ...ANTI_ARTIFACT_RULES.face.map((r) => `- ${r}`),
      '',
      'BODY:',
      ...ANTI_ARTIFACT_RULES.body.map((r) => `- ${r}`),
      '',
      'TRANSITIONS:',
      ...ANTI_ARTIFACT_RULES.transitions.map((r) => `- ${r}`),
      '',
      'GENERAL:',
      ...ANTI_ARTIFACT_RULES.general.map((r) => `- ${r}`),
    ];

    return rules.join('\n');
  }

  // ==========================================================================
  // Recommended Settings
  // ==========================================================================

  /**
   * Get recommended settings combo for content type
   */
  getRecommendedSettings(contentType: string): RecommendedSettings {
    const normalizedType = contentType.toLowerCase().replace(/[\s-]/g, '_');

    // Check for exact match
    if (CONTENT_TYPE_RECOMMENDATIONS[normalizedType]) {
      return CONTENT_TYPE_RECOMMENDATIONS[normalizedType];
    }

    // Check for partial matches
    for (const [key, value] of Object.entries(CONTENT_TYPE_RECOMMENDATIONS)) {
      if (normalizedType.includes(key) || key.includes(normalizedType)) {
        return value;
      }
    }

    // Default recommendations
    return {
      settingId: 'living_room_conversational',
      lightingId: 'natural_window',
      cameraPresetId: 'testimonial_standard',
      energyLevel: 4,
    };
  }

  // ==========================================================================
  // Model-Specific Optimization
  // ==========================================================================

  /**
   * Optimize prompt for specific video model
   */
  optimizeForModel(
    prompt: string,
    model: 'veo' | 'kling' | 'runway' | 'pika'
  ): string {
    switch (model) {
      case 'veo':
        return this.optimizeForVeo(prompt);
      case 'kling':
        return this.optimizeForKling(prompt);
      case 'runway':
        return this.optimizeForRunway(prompt);
      case 'pika':
        return this.optimizeForPika(prompt);
      default:
        return prompt;
    }
  }

  /**
   * Optimize prompt for Veo
   */
  private optimizeForVeo(prompt: string): string {
    const veoPrefix = `=== VEO VIDEO GENERATION PROMPT ===

STYLE: Photorealistic, cinematic quality, UGC-style social media advertisement
FORMAT: Single continuous shot unless otherwise specified

`;

    const veoSuffix = `

=== VEO-SPECIFIC INSTRUCTIONS ===
- Maintain character consistency throughout the entire duration
- Use natural, fluid movements
- Keep lighting consistent across all frames
- Ensure dialogue-to-lip-sync accuracy
- Preserve high detail in close-up shots`;

    return veoPrefix + prompt + veoSuffix;
  }

  /**
   * Optimize prompt for Kling
   */
  private optimizeForKling(prompt: string): string {
    // Kling works better with motion-focused descriptions
    const klingPrefix = `=== KLING VIDEO PROMPT ===

MOTION STYLE: Natural, realistic human movement
QUALITY: High definition, smooth motion

`;

    const klingSuffix = `

=== KLING-SPECIFIC ===
- Focus on natural body movement flow
- Emphasize realistic gesture timing
- Keep facial micro-expressions subtle
- Smooth motion interpolation between key poses`;

    // Simplify complex descriptions for Kling
    const simplified = prompt
      .replace(/=== STORYBOARD ===/g, 'SCENE DESCRIPTION:')
      .replace(/TECHNICAL REQUIREMENTS:/g, 'OUTPUT:');

    return klingPrefix + simplified + klingSuffix;
  }

  /**
   * Optimize prompt for Runway Gen-3
   */
  private optimizeForRunway(prompt: string): string {
    // Runway prefers concise, key-frame focused prompts
    const runwayPrefix = `VIDEO: Realistic UGC-style advertisement

`;

    // Extract key visual elements
    const simplified = prompt
      .replace(/=== [A-Z\s]+ ===/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const runwaySuffix = `

STYLE: Photorealistic, cinematic lighting, natural movement
CAMERA: Stable with subtle movement
QUALITY: 4K, high detail`;

    return runwayPrefix + simplified + runwaySuffix;
  }

  /**
   * Optimize prompt for Pika
   */
  private optimizeForPika(prompt: string): string {
    // Pika works best with shorter, more focused prompts
    const pikaPrefix = `Create a realistic video of: `;

    // Extract core elements only
    const coreElements: string[] = [];

    // Extract character description
    const charMatch = prompt.match(/CHARACTER[:\s]*([^=\n]+)/i);
    if (charMatch) coreElements.push(charMatch[1].trim());

    // Extract setting
    const settingMatch = prompt.match(/SETTING[:\s]*([^=\n]+)/i);
    if (settingMatch) coreElements.push(`in ${settingMatch[1].trim()}`);

    // Extract action
    const actionMatch = prompt.match(/ACTION[:\s]*([^=\n]+)/i);
    if (actionMatch) coreElements.push(actionMatch[1].trim());

    const pikaSuffix = `. Natural lighting, realistic movement, high quality.`;

    return pikaPrefix + coreElements.join(', ') + pikaSuffix;
  }

  // ==========================================================================
  // Private Helper Methods
  // ==========================================================================

  /**
   * Build action description from parsed beats
   */
  private buildActionDescription(
    beats: ActionBeat[],
    energy: EnergyLevel | undefined,
    config: VideoPromptConfig
  ): string {
    const actionParts: string[] = [];

    actionParts.push(`ENERGY LEVEL: ${config.energyLevel}/10`);
    if (energy) {
      actionParts.push(`DELIVERY: ${energy.description}`);
      actionParts.push(`VOICE: ${energy.voice_characteristics}`);
      actionParts.push(`GESTURES: ${energy.gesture_characteristics}`);
    }

    actionParts.push('');
    actionParts.push('ACTION SEQUENCE:');

    beats.forEach((beat) => {
      actionParts.push(`[${beat.timestamp}] ${beat.suggestedAction}`);
      if (beat.dialogue) {
        actionParts.push(`  Dialogue: "${beat.dialogue}"`);
      }
    });

    return actionParts.join('\n');
  }

  /**
   * Build technical specifications
   */
  private buildTechnicalSpecs(config: VideoPromptConfig): string {
    const specs: string[] = [];

    specs.push(`ASPECT RATIO: ${config.aspectRatio}`);
    specs.push(`DURATION: ${config.duration} seconds`);
    specs.push(`QUALITY: ${config.quality}`);

    // Add aspect ratio context
    switch (config.aspectRatio) {
      case '9:16':
        specs.push('FORMAT: Vertical/Portrait - optimized for TikTok, Instagram Reels, YouTube Shorts');
        break;
      case '16:9':
        specs.push('FORMAT: Horizontal/Landscape - optimized for YouTube, Facebook, TV');
        break;
      case '1:1':
        specs.push('FORMAT: Square - optimized for Instagram Feed, Facebook Feed');
        break;
    }

    // Add quality context
    switch (config.quality) {
      case 'standard':
        specs.push('RENDER: Standard quality, optimized for fast generation');
        break;
      case 'high':
        specs.push('RENDER: High quality, sharp details, good compression');
        break;
      case 'cinematic':
        specs.push('RENDER: Cinematic quality, film-like color grading, shallow depth of field');
        break;
    }

    return specs.join('\n');
  }

  /**
   * Assemble all prompt components into final prompt
   */
  private assemblePrompt(
    structured: GeneratedVideoPrompt['structuredPrompt'],
    config: VideoPromptConfig
  ): string {
    const sections: string[] = [];

    // Header
    sections.push('=== AI VIDEO GENERATION PROMPT ===');
    sections.push(`Duration: ${config.duration}s | Aspect: ${config.aspectRatio} | Quality: ${config.quality}`);
    sections.push('');

    // Character
    sections.push('=== CHARACTER ===');
    sections.push(structured.characterDescription);
    sections.push('');

    // Environment
    sections.push('=== ENVIRONMENT ===');
    sections.push('SETTING:');
    sections.push(structured.settingDescription);
    sections.push('');
    sections.push('LIGHTING:');
    sections.push(structured.lightingDescription);
    sections.push('');

    // Action
    sections.push('=== ACTION & DELIVERY ===');
    sections.push(structured.action);
    sections.push('');

    // Camera
    sections.push('=== CAMERA WORK ===');
    sections.push(structured.cameraWork);
    sections.push('');

    // Technical
    sections.push('=== TECHNICAL SPECS ===');
    sections.push(structured.technicalSpecs);

    // Safety rules if included
    if (structured.safetyRules) {
      sections.push('');
      sections.push(structured.safetyRules);
    }

    return sections.join('\n');
  }

  /**
   * Static method - get available presets
   */
  static getAvailablePresets() {
    return {
      characters: CHARACTER_PRESETS.map((c) => ({
        id: c.id,
        name: c.name,
        gender: c.gender,
        ageRange: c.age_range,
        styleKeywords: c.style_keywords,
        bestFor: c.best_for,
      })),
      settings: SETTING_PRESETS.map((s) => ({
        id: s.id,
        name: s.name,
        displayName: s.display_name,
        description: s.description,
        category: s.category,
        bestFor: s.best_for,
      })),
      lightings: LIGHTING_PRESETS.map((l) => ({
        id: l.id,
        name: l.name,
        displayName: l.display_name,
        description: l.description,
        mood: l.mood,
        bestFor: l.best_for,
      })),
      cameraPresets: CAMERA_PRESETS.map((c) => ({
        id: c.id,
        name: c.display_name,
        description: c.description,
        movement: c.movement,
        bestFor: c.best_for,
      })),
      energyLevels: ENERGY_LEVELS.map((e) => ({
        level: e.level,
        name: e.name,
        description: e.description,
        examples: e.best_for,
      })),
      recommendedCombos: Object.entries(CONTENT_TYPE_RECOMMENDATIONS).map(([contentType, settings]) => ({
        contentType,
        ...settings,
      })),
    };
  }
}

// ============================================================================
// Exports
// ============================================================================

export {
  CHARACTER_PRESETS,
  buildCharacterPrompt,
  buildCharacterPromptFromPillars,
  getCharacterById,
  type CharacterPreset,
  SETTING_PRESETS,
  LIGHTING_PRESETS,
  CAMERA_PRESETS,
  ENERGY_LEVELS,
  getSettingById,
  getLightingById,
  getCameraById,
  getRecommendedCombo,
  getEnergyLevel,
  type SettingPreset,
  type LightingPreset,
  type CameraPreset,
  type EnergyLevel,
  ANTI_ARTIFACT_RULES,
  CONTENT_TYPE_RECOMMENDATIONS,
};
