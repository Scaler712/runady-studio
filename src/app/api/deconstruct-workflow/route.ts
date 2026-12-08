import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleAIFileManager, FileState } from "@google/generative-ai/server";
import { protectedApi } from "@/lib/api-utils";
import type { AuthenticatedRequest } from "@/lib/api-auth";

// =============================================================================
// Gemini Video Analysis Prompt
//
// Design rule: DETECT the video's format, don't PRESCRIBE one. The previous
// version hard-coded a "selfie iPhone UGC" aesthetic into every imagePrompt,
// which destroyed podcast-studio / talking-head / ad-mixed-cut videos. This
// prompt forces format detection first, then describes what's actually on
// screen (set, cameras, captions, multiple characters) verbatim.
// =============================================================================

const SCENE_ANALYSIS_PROMPT = `You are a forensic video deconstruction analyst. Your output is used to REPRODUCE this video with generative AI — scene-for-scene, cut-for-cut, word-for-word. You must describe what is ACTUALLY on screen. You must NOT paraphrase. You must NOT impose a default aesthetic.

════════════════════════════════════════════════════════
STEP 0 — FORMAT DETECTION (required before anything else)
════════════════════════════════════════════════════════

Choose exactly one "format" tag based on what you see:

- "ugc_selfie_vertical" — phone front-camera, single person at arm's length, handheld/selfie grip
- "podcast_studio" — one or more people at microphones (boom or desktop) in a dressed set, third-person cameras, professional lighting
- "talking_head_interview" — single subject, studio lighting, DSLR/mirrorless framing, tripod
- "product_demo" — product-focused shots, close-ups on packaging/use, hand inserts
- "reaction_commentary" — person reacting to something; green-screen or picture-in-picture possible
- "ad_mixed_cuts" — multi-shot brand ad combining b-roll, voiceover, products, sets
- "meme_stitch" — fast cuts, reaction clips, meme captions, split-screen
- "other" — if nothing fits; then populate "formatDescription"

Detect "aspectRatio" from the video frames: one of "9:16", "16:9", "1:1", "4:5", or "other". NEVER guess.

Detect "totalDuration" in seconds.

Detect "captionStyle" — are there burned-in / animated on-screen captions that are part of the creative (not subtitles added by a player)? If yes, describe exact font weight, base color, highlight/accent color, position, size relative to frame, and animation style (pop-in per word, keyword highlight, typewriter, etc.). If absent, set "present": false.

Decide "useCaptionsInOutput": true if the captions are part of the creative style and should be reproduced, false otherwise.

════════════════════════════════════════════════════════
STEP 1 — CHARACTER INVENTORY (one entry PER distinct person)
════════════════════════════════════════════════════════

List EVERY person who appears. Do not merge. Do not drop secondary speakers. For each:

- id: "char_1", "char_2", ... (stable across scenes)
- voiceTag: "voice_1", "voice_2", ... (stable; same speaker always gets the same tag)
- shortName: brief recognizable label (e.g. "curly-hair woman in goop hoodie")
- fullPhysicalPrompt: exhaustive fixed description — age range, face shape, eye color + shape + eyelid detail, nose bridge + tip shape, lip shape with Cupid's bow detail, hair color/length/style/texture including how it's parted and how it falls, skin tone with undertone and visible texture (pores, freckles, blemishes where realistic), body build, outfit with fabric type + exact colors + fit + cut, jewelry, accessories, visible tattoos, posture
- wardrobe: pin this one outfit — same across every scene the character appears in
- defaultFraming: typical framing of this character in the video (e.g. "medium close-up, seated on pink velvet loveseat, right side of frame, boom microphone in foreground")
- voiceCharacteristics: pitch, accent, pace, energy, vocal fry, breathiness, etc.

If the video has multiple characters who speak, EVERY character gets a full entry. There is no "main subject + ignore the rest."

════════════════════════════════════════════════════════
STEP 2 — SET, PROPS, AUDIO
════════════════════════════════════════════════════════

- set.location: what kind of space (podcast studio / kitchen / bedroom / outdoor street / store etc.)
- set.description: walls, floor, furniture, lighting fixtures, signage, decor, props in background, window/light sources — EVERY recurring visual element
- set.colorPalette: 2-4 dominant colors / moods
- set.lightingLook: key light direction + quality + color temp, fill, practicals (neon signs, ring lights, lamps)
- props: array of foreground objects (mic, product, phone, bottle, etc.)
- audio.hasMusic: boolean; if true, describe music.style
- audio.ambience: room tone, background, any SFX
- audio.voiceCount: number of distinct speakers

════════════════════════════════════════════════════════
STEP 3 — SCENE-BY-SCENE BREAKDOWN
════════════════════════════════════════════════════════

A "scene" is one continuous shot between cuts. Up to {{MAX_SCENES}} scenes. If there are more cuts than the cap, keep the most narratively important ones in order. Do NOT merge quick reaction cuts into a static block — reaction cuts ARE the style.

For each scene:

- sceneIndex (0-based)
- startTime, endTime (format "0.0s")
- duration (seconds, number)
- charactersPresent: array of character ids visible in this scene
- primaryCharacterId: the speaker / focal character for this shot
- framing: extreme close-up | close-up | medium close-up | medium | medium wide | wide (pick one, then add detail: "medium close-up, slightly low angle, centered, 9:16")
- cameraMotion: "static tripod" | "locked-off" | "handheld micro-sway" | "slow push-in" | "selfie-grip jitter" | "whip pan" etc.
- lighting: full description (match set.lightingLook + any change)
- action: beat-by-beat physical actions (e.g. "leans forward, raises left hand palm-up, shakes head no")
- expression: eyes + eyebrows + mouth + energy (exact, not "happy")
- dialogue: EXACT word-for-word transcript, INCLUDING filler words ("like", "um", "you know"), natural pauses as "(pause)", emphasized words in CAPS. If two characters trade lines within one scene, use a two-line format with their voice tags.
- onScreenText: exact caption/overlay text visible in this scene, or empty string
- imagePrompt: a single flowing paragraph (150+ words) describing a single keyframe. MUST:
    1. Open with the format-appropriate framing description (e.g. "Vertical 9:16 frame from a professional podcast studio two-shot setup, filmed on a mirrorless camera with cinema lens, medium close-up…"). Do NOT say "selfie-style iPhone" unless format is ugc_selfie_vertical.
    2. Then copy-paste the primary character's fullPhysicalPrompt verbatim (so every scene renders the same person).
    3. Then describe the set/props exactly as in set.description.
    4. Then framing + camera + lighting + color grade.
    5. Then (if captionStyle.useCaptionsInOutput) append caption description with the exact onScreenText.
- videoPrompt: a single flowing paragraph (150+ words) that animates the keyframe. MUST:
    1. State camera behavior first (static / sway / push-in etc.)
    2. List discrete action beats
    3. Describe expression shift
    4. Dialogue with voice tag prefix: "<<<voice_1>>> she said: \\"exact transcript\\"" — one line per speaker
    5. Audio/ambience ("Recorded through boom mic, faint room tone; no music; one clean cut at end.")

════════════════════════════════════════════════════════
CRITICAL RULES (read twice)
════════════════════════════════════════════════════════

1. NO DEFAULT AESTHETIC. Only say "selfie", "iPhone", "handheld", "front-camera" if you actually see selfie/phone footage. If it's a podcast studio with boom mics, say so. If it's a talking-head interview on a cinema camera, say so.

2. MULTI-CHARACTER VIDEOS. Every speaker gets a full character entry. Every scene has a primaryCharacterId. The imagePrompt for a scene reproduces that character's fullPhysicalPrompt verbatim. If a scene shows two characters in frame, charactersPresent has both ids and the imagePrompt describes both.

3. EXACT DIALOGUE. Word-for-word. Include filler words. Include repetition. Include interruption. If unsure, write "(inaudible)" rather than guess.

4. VOICE TAG CONSISTENCY. If char_1 is voice_1 in scene 0, she is voice_1 in every other scene. Same for char_2 → voice_2, etc.

5. CAPTIONS. If captionStyle.useCaptionsInOutput is true, the captions are a CREATIVE ELEMENT, not an error. Include them in imagePrompt. Do NOT list them in qualityControlNegatives.

6. CHARACTER-CONSISTENCY COPY-PASTE. Every imagePrompt starts with the SAME set of facial-feature words from the character's fullPhysicalPrompt. Do not paraphrase across scenes.

7. OUTPUT FORMAT. Return a single JSON object only. No markdown fences. No prose outside JSON.

════════════════════════════════════════════════════════
OUTPUT SCHEMA
════════════════════════════════════════════════════════

{
  "format": "podcast_studio",
  "formatDescription": null,
  "aspectRatio": "9:16",
  "totalDuration": "35s",
  "sceneCount": 10,
  "characters": [
    {
      "id": "char_1",
      "voiceTag": "voice_1",
      "shortName": "curly-hair woman in black goop hoodie",
      "fullPhysicalPrompt": "A woman in her late 20s with a warm medium-brown skin tone and natural texture showing realistic pores, oval face with defined cheekbones, dark brown almond-shaped eyes with lightly defined double-eyelid creases, naturally groomed eyebrows, straight slender nose with a rounded tip, full lips with a subtle Cupid's bow, shoulder-length dark brown tight spiral curls parted naturally in the middle and falling past the shoulders, slim athletic build, wearing an oversized black cotton-fleece hoodie with a small cream 'goop' wordmark logo center chest, small gold hoop earrings, no visible makeup beyond a natural lip gloss.",
      "wardrobe": "oversized black goop hoodie + medium-wash blue jeans",
      "defaultFraming": "seated on pink velvet loveseat, centered medium close-up, boom microphone on stand in right foreground",
      "voiceCharacteristics": "female, late 20s–early 30s, American, warm conversational tone with a touch of vocal fry, quick pace, emphatic on keywords"
    }
  ],
  "set": {
    "location": "podcast studio",
    "description": "Green-teal tiled wall panels with geometric diamond pattern on the left, a cluster of frosted glass block window detail behind the sitter, a glowing white neon microphone outline sign on the upper right wall, two floating oak shelves with small ceramic figurines and decor objects, a dusty-pink velvet loveseat with visible piping seams, a boom microphone stand with pop filter and a small burgundy cube logo windscreen with the podcast name.",
    "colorPalette": "muted teal, dusty pink, warm cream, soft white neon",
    "lightingLook": "soft key light from camera-front-left, gentle fill, practical glow from neon sign on set-right, color temp ~4800K, clean broadcast look — not harsh, not moody"
  },
  "props": ["boom microphone with pop filter", "burgundy cube logo mic windscreen", "pink velvet loveseat"],
  "captionStyle": {
    "present": true,
    "useCaptionsInOutput": true,
    "font": "extra-bold rounded sans-serif (Proxima/Gotham-like, ~900 weight)",
    "baseColor": "pure white with subtle black stroke",
    "accentColor": "saturated yellow for emphasized keywords",
    "position": "lower-center, occupying roughly the lower third",
    "size": "very large — keyword occupies ~40% of frame width",
    "animation": "word-by-word pop-in synced with speech, emphasized keyword appears one beat late in yellow"
  },
  "scenes": [
    {
      "sceneIndex": 0,
      "startTime": "0.0s",
      "endTime": "3.0s",
      "duration": 3,
      "charactersPresent": ["char_1"],
      "primaryCharacterId": "char_1",
      "framing": "medium close-up, slightly below eye level, centered 9:16, subject occupies middle of frame with boom mic crossing lower-right",
      "cameraMotion": "static locked-off tripod",
      "lighting": "soft front-left key, gentle fill, faint neon accent from right",
      "action": "leans slightly forward, raises both hands palms-up in a 'wait' gesture, tilts head",
      "expression": "eyes wide, eyebrows raised, mouth open mid-word in an animated 'okay wait' beat",
      "dialogue": "okay wait",
      "onScreenText": "OKAY WAIT",
      "imagePrompt": "Vertical 9:16 frame from a professional podcast studio two-shot setup, filmed on a mirrorless cinema camera with a medium-focal-length lens, medium close-up from slightly below eye level. A woman in her late 20s with a warm medium-brown skin tone and natural texture showing realistic pores, oval face with defined cheekbones, dark brown almond-shaped eyes with lightly defined double-eyelid creases, naturally groomed eyebrows, straight slender nose with a rounded tip, full lips with a subtle Cupid's bow, shoulder-length dark brown tight spiral curls parted naturally in the middle, slim athletic build, wearing an oversized black cotton-fleece hoodie with a small cream 'goop' wordmark on the chest, small gold hoop earrings. She is seated on a dusty-pink velvet loveseat with visible piping, a boom microphone with pop filter and burgundy cube logo windscreen crossing the lower-right of the frame. Behind her: green-teal tiled wall panels with a geometric diamond pattern on the left, a cluster of frosted glass block window detail directly behind her, a glowing white neon microphone outline sign on the upper right wall, two floating oak shelves with small ceramic figurines. Soft key light from camera-front-left, gentle fill, warm neon accent from the right at ~4800K, clean broadcast look. Large extra-bold rounded sans-serif caption 'OKAY WAIT' burned into the lower third in pure white with a subtle black stroke, the keyword 'WAIT' highlighted in saturated yellow, occupying ~40% of the frame width.",
      "videoPrompt": "static locked-off tripod, no camera movement. she leans slightly forward toward the microphone, raises both hands palms-up in a 'wait' gesture at chest height, tilts her head a few degrees to camera-right. her eyes widen, eyebrows lift, mouth opens mid-word. <<<voice_1>>> she said: \\"okay wait\\". Recorded through a studio boom microphone — clean close-mic voice with minimal room tone, faint HVAC hum of the studio, no music, no cuts within the shot; one clean hard cut at end."
    }
  ],
  "audio": {
    "hasMusic": false,
    "musicStyle": null,
    "ambience": "studio room tone, faint HVAC hum",
    "voiceCount": 2
  }
}

Return JSON only. No markdown. No prose before or after.`;

// =============================================================================
// Typed analysis result
// =============================================================================

interface Character {
  id: string;
  voiceTag: string;
  shortName: string;
  fullPhysicalPrompt: string;
  wardrobe: string;
  defaultFraming?: string;
  voiceCharacteristics?: string;
}

interface CaptionStyle {
  present: boolean;
  useCaptionsInOutput?: boolean;
  font?: string;
  baseColor?: string;
  accentColor?: string;
  position?: string;
  size?: string;
  animation?: string;
}

interface SceneEntry {
  sceneIndex: number;
  startTime: string;
  endTime: string;
  duration: number;
  charactersPresent: string[];
  primaryCharacterId: string;
  framing: string;
  cameraMotion: string;
  lighting: string;
  action: string;
  expression: string;
  dialogue: string;
  onScreenText?: string;
  imagePrompt: string;
  videoPrompt: string;
}

interface GeminiAnalysis {
  format: string;
  formatDescription?: string | null;
  aspectRatio: string;
  totalDuration: string;
  sceneCount: number;
  characters: Character[];
  set: {
    location?: string;
    description?: string;
    colorPalette?: string;
    lightingLook?: string;
  };
  props?: string[];
  captionStyle?: CaptionStyle;
  scenes: SceneEntry[];
  audio: {
    hasMusic: boolean;
    musicStyle?: string | null;
    ambience?: string;
    voiceCount?: number;
  };
}

// =============================================================================
// Utilities
// =============================================================================

// Kling 3.0 Pro only accepts these exact durations. Snap any arbitrary scene
// duration to the nearest supported value so the node is valid on first import.
const KLING_DURATIONS = [3, 5, 10, 15] as const;
function snapDuration(d: number): number {
  if (!Number.isFinite(d) || d <= 0) return 5;
  return KLING_DURATIONS.reduce((best, v) =>
    Math.abs(v - d) < Math.abs(best - d) ? v : best,
  KLING_DURATIONS[0] as number);
}

function resolveAspect(a: string | undefined): '9:16' | '16:9' | '1:1' {
  const v = (a || '').trim();
  if (v === '16:9') return '16:9';
  if (v === '1:1') return '1:1';
  // 4:5 and "other" fall back to 9:16 since our models don't support arbitrary ratios
  return '9:16';
}

function resolutionFromAspect(aspect: '9:16' | '16:9' | '1:1'): string {
  if (aspect === '16:9') return 'landscape_16_9';
  if (aspect === '1:1') return 'square_hd';
  return 'portrait_16_9';
}

function findCharacterById(chars: Character[], id: string | undefined): Character | undefined {
  if (!id) return undefined;
  return chars.find((c) => c.id === id);
}

function shortNameOf(c: Character, fallbackIdx: number): string {
  return (c.shortName && c.shortName.trim()) || `character ${fallbackIdx + 1}`;
}

function physicalPromptOf(c: Character, fallback: string): string {
  return (c.fullPhysicalPrompt && c.fullPhysicalPrompt.trim()) || fallback;
}

// =============================================================================
// Workflow generators
// =============================================================================

/**
 * Simple mode: one master reference image per character, then per-scene image +
 * video nodes wired back to the primary character's master. Prompts inline on
 * the generation nodes (no separate text_note column). Cap: 4 scenes.
 */
function generateWorkflowJSONSimple(analysis: GeminiAnalysis): string {
  const nodes: Array<Record<string, unknown>> = [];
  const edges: Array<Record<string, unknown>> = [];
  const aspect = resolveAspect(analysis.aspectRatio);
  const sceneCap = 4;
  const scenes = analysis.scenes.slice(0, sceneCap);
  const characters = (analysis.characters && analysis.characters.length > 0)
    ? analysis.characters
    : [{
        id: 'char_1',
        voiceTag: 'voice_1',
        shortName: 'primary subject',
        fullPhysicalPrompt: scenes[0]?.imagePrompt || 'primary subject',
        wardrobe: '',
      } as Character];

  const voiceCount = analysis.audio?.voiceCount ?? characters.length;
  const sharedVoiceIds = voiceCount > 0
    ? Array.from({ length: voiceCount }, (_, vi) => ({ id: '', label: `voice_${vi + 1}` }))
    : undefined;

  // One master image per character at the top row (y=0)
  const charMasterId: Record<string, string> = {};
  characters.forEach((c, idx) => {
    const id = `image-generation-master-${idx}`;
    charMasterId[c.id] = id;
    const name = shortNameOf(c, idx);
    nodes.push({
      id,
      type: 'image_generation',
      position: { x: idx * 500, y: 0 },
      data: {
        type: 'image_generation',
        label: `Character ${idx + 1} — ${name.slice(0, 40)}`,
        config: {
          model: 'nano-banana-2',
          prompt: physicalPromptOf(c, name),
          promptFromInput: false,
          aspectRatio: aspect,
          resolution: '4K',
          outputFormat: 'png',
          numImages: 1,
        },
      },
    });
  });

  // Scenes stacked below master row
  const sceneRowY = 600;
  scenes.forEach((scene, i) => {
    const primary = findCharacterById(characters, scene.primaryCharacterId) || characters[0];
    const masterId = charMasterId[primary.id];
    const hasDialogue = !!(scene.dialogue && scene.dialogue.trim().length > 0);
    const sceneImgId = `image-generation-${i}`;
    const vidGenId = `video-generation-${i}`;
    const yBase = sceneRowY + i * 500;

    nodes.push({
      id: sceneImgId,
      type: 'image_generation',
      position: { x: 0, y: yBase },
      data: {
        type: 'image_generation',
        label: `Scene ${i + 1} — Keyframe`,
        config: {
          model: 'nano-banana-2',
          prompt: scene.imagePrompt,
          promptFromInput: false,
          imageFromInput: true,
          aspectRatio: aspect,
          resolution: '4K',
          outputFormat: 'png',
          numImages: 1,
        },
      },
    });

    edges.push({
      id: `e-master-scene-${i}`,
      source: masterId,
      target: sceneImgId,
      sourceHandle: 'circle-handle',
      targetHandle: 'reference_image',
    });

    nodes.push({
      id: vidGenId,
      type: 'video_generation',
      position: { x: 500, y: yBase },
      data: {
        type: 'video_generation',
        label: `Scene ${i + 1} — Video`,
        config: {
          model: 'kling-pro',
          prompt: scene.videoPrompt,
          promptFromInput: false,
          duration: snapDuration(scene.duration),
          aspectRatio: aspect,
          sourceType: 'image_to_video',
          generateAudio: hasDialogue || (analysis.audio?.voiceCount ?? 0) > 0,
          mode: 'pro',
          voiceControl: hasDialogue,
          voiceIds: hasDialogue ? sharedVoiceIds : undefined,
        },
      },
    });

    edges.push({
      id: `e-img-vid-${i}`,
      source: sceneImgId,
      target: vidGenId,
      sourceHandle: 'circle-handle',
      targetHandle: 'start_frame',
    });
  });

  // Assembly + export
  const assemblyId = 'assembly-final';
  const assemblyY = sceneRowY + Math.floor(scenes.length / 2) * 500;
  nodes.push({
    id: assemblyId,
    type: 'assembly',
    position: { x: 1000, y: assemblyY },
    data: {
      type: 'assembly',
      label: `Assembly — ${scenes.length} clips`,
      config: {
        resolution: resolutionFromAspect(aspect),
        manualVideoUrls: [],
      },
    },
  });
  scenes.forEach((_, i) => {
    edges.push({
      id: `e-vidgen-${i}-assembly`,
      source: `video-generation-${i}`,
      target: assemblyId,
      sourceHandle: 'circle-handle',
      targetHandle: 'video',
    });
  });

  const exportId = 'export-final';
  nodes.push({
    id: exportId,
    type: 'export',
    position: { x: 1500, y: assemblyY },
    data: {
      type: 'export',
      label: 'Export',
      config: {
        destination: 'library',
        format: 'mp4',
        quality: 'high',
        fileNameTemplate: 'deconstructed-{{date}}-{{index}}',
      },
    },
  });
  edges.push({
    id: 'e-assembly-export',
    source: assemblyId,
    target: exportId,
    sourceHandle: 'circle-handle',
    targetHandle: 'content',
  });

  return JSON.stringify({ nodes, edges });
}

/**
 * Detailed mode: one text_note + master image per character (columns 1+2), then
 * per scene a scene-edit text_note, a scene-specific image (img2img from the
 * primary character master), a video-prompt text_note, and a video-generation
 * node. Cap: 10 scenes.
 */
function generateWorkflowJSON(analysis: GeminiAnalysis): string {
  const nodes: Array<Record<string, unknown>> = [];
  const edges: Array<Record<string, unknown>> = [];
  const aspect = resolveAspect(analysis.aspectRatio);
  const sceneCap = 10;
  const scenes = analysis.scenes.slice(0, sceneCap);
  const characters = (analysis.characters && analysis.characters.length > 0)
    ? analysis.characters
    : [{
        id: 'char_1',
        voiceTag: 'voice_1',
        shortName: 'primary subject',
        fullPhysicalPrompt: scenes[0]?.imagePrompt || 'primary subject',
        wardrobe: '',
      } as Character];

  const voiceCount = analysis.audio?.voiceCount ?? characters.length;
  const sharedVoiceIds = voiceCount > 0
    ? Array.from({ length: voiceCount }, (_, vi) => ({ id: '', label: `voice_${vi + 1}` }))
    : undefined;

  // Row 0: Character text notes (col 0) + master images (col 1), one per character
  const charMasterId: Record<string, string> = {};
  characters.forEach((c, idx) => {
    const textId = `text-note-char-${idx}`;
    const masterImgId = `image-generation-master-${idx}`;
    charMasterId[c.id] = masterImgId;
    const yBase = idx * 450;
    const name = shortNameOf(c, idx);

    nodes.push({
      id: textId,
      type: 'text_note',
      position: { x: 0, y: yBase },
      data: {
        type: 'text_note',
        label: `Character ${idx + 1} — ${name.slice(0, 40)}`,
        config: {
          content: physicalPromptOf(c, name),
          fontSize: 'sm',
          color: 'gray',
        },
      },
      style: { width: 400, height: 350 },
    });

    nodes.push({
      id: masterImgId,
      type: 'image_generation',
      position: { x: 500, y: yBase },
      data: {
        type: 'image_generation',
        label: `Character ${idx + 1} — Master Ref`,
        config: {
          model: 'nano-banana-2',
          prompt: '',
          promptFromInput: true,
          aspectRatio: aspect,
          resolution: '4K',
          outputFormat: 'png',
          numImages: 1,
        },
      },
    });

    edges.push({
      id: `e-char-text-img-${idx}`,
      source: textId,
      target: masterImgId,
      sourceHandle: 'circle-handle',
      targetHandle: 'text_prompt',
    });
  });

  // Scenes below character block
  const sceneStartY = characters.length * 450 + 200;

  scenes.forEach((scene, i) => {
    const primary = findCharacterById(characters, scene.primaryCharacterId) || characters[0];
    const masterId = charMasterId[primary.id];
    const yBase = sceneStartY + i * 500;
    const hasDialogue = !!(scene.dialogue && scene.dialogue.trim().length > 0);

    const sceneEditTextId = `text-note-edit-${i}`;
    const sceneImgId = `image-generation-${i}`;
    const videoPromptTextId = `text-note-vid-${i}`;
    const vidGenId = `video-generation-${i}`;

    nodes.push({
      id: sceneEditTextId,
      type: 'text_note',
      position: { x: 500, y: yBase + 250 },
      data: {
        type: 'text_note',
        label: `Scene ${i + 1} — Image Prompt`,
        config: {
          content: scene.imagePrompt,
          fontSize: 'sm',
          color: 'gray',
        },
      },
      style: { width: 350, height: 200 },
    });

    nodes.push({
      id: sceneImgId,
      type: 'image_generation',
      position: { x: 1000, y: yBase },
      data: {
        type: 'image_generation',
        label: `Scene ${i + 1} — Keyframe [${shortNameOf(primary, 0).slice(0, 24)}]`,
        config: {
          model: 'nano-banana-2',
          prompt: '',
          promptFromInput: true,
          imageFromInput: true,
          aspectRatio: aspect,
          resolution: '4K',
          outputFormat: 'png',
          numImages: 1,
        },
      },
    });

    edges.push({
      id: `e-master-scene-${i}`,
      source: masterId,
      target: sceneImgId,
      sourceHandle: 'circle-handle',
      targetHandle: 'reference_image',
    });
    edges.push({
      id: `e-edit-text-scene-${i}`,
      source: sceneEditTextId,
      target: sceneImgId,
      sourceHandle: 'circle-handle',
      targetHandle: 'text_prompt',
    });

    nodes.push({
      id: videoPromptTextId,
      type: 'text_note',
      position: { x: 1000, y: yBase + 250 },
      data: {
        type: 'text_note',
        label: `Scene ${i + 1} — Video Prompt`,
        config: {
          content: scene.videoPrompt,
          fontSize: 'sm',
          color: 'gray',
        },
      },
      style: { width: 350, height: 200 },
    });

    nodes.push({
      id: vidGenId,
      type: 'video_generation',
      position: { x: 1500, y: yBase },
      data: {
        type: 'video_generation',
        label: `Scene ${i + 1} — Video`,
        config: {
          model: 'kling-pro',
          prompt: '',
          promptFromInput: true,
          duration: snapDuration(scene.duration),
          aspectRatio: aspect,
          sourceType: 'image_to_video',
          generateAudio: hasDialogue || (analysis.audio?.voiceCount ?? 0) > 0,
          mode: 'pro',
          voiceControl: hasDialogue,
          voiceIds: hasDialogue ? sharedVoiceIds : undefined,
        },
      },
    });

    edges.push({
      id: `e-sceneimg-vid-${i}`,
      source: sceneImgId,
      target: vidGenId,
      sourceHandle: 'circle-handle',
      targetHandle: 'start_frame',
    });
    edges.push({
      id: `e-vidtext-vid-${i}`,
      source: videoPromptTextId,
      target: vidGenId,
      sourceHandle: 'circle-handle',
      targetHandle: 'text_prompt',
    });
  });

  // Assembly + export
  const assemblyId = 'assembly-final';
  const assemblyY = sceneStartY + Math.floor(scenes.length / 2) * 500;
  nodes.push({
    id: assemblyId,
    type: 'assembly',
    position: { x: 2000, y: assemblyY },
    data: {
      type: 'assembly',
      label: `Assembly — ${scenes.length} clips`,
      config: {
        resolution: resolutionFromAspect(aspect),
        manualVideoUrls: [],
      },
    },
  });
  scenes.forEach((_, i) => {
    edges.push({
      id: `e-vidgen-${i}-assembly`,
      source: `video-generation-${i}`,
      target: assemblyId,
      sourceHandle: 'circle-handle',
      targetHandle: 'video',
    });
  });

  const exportId = 'export-final';
  nodes.push({
    id: exportId,
    type: 'export',
    position: { x: 2500, y: assemblyY },
    data: {
      type: 'export',
      label: 'Export',
      config: {
        destination: 'library',
        format: 'mp4',
        quality: 'high',
        fileNameTemplate: 'deconstructed-{{date}}-{{index}}',
      },
    },
  });
  edges.push({
    id: 'e-assembly-export',
    source: assemblyId,
    target: exportId,
    sourceHandle: 'circle-handle',
    targetHandle: 'content',
  });

  return JSON.stringify({ nodes, edges });
}

// =============================================================================
// API Handler
// =============================================================================

async function handlePost(request: AuthenticatedRequest) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json(
      { error: "Gemini API not configured. Add GEMINI_API_KEY to environment." },
      { status: 500 },
    );
  }

  const body = await request.json();
  const videoUrl = body.videoUrl;
  const mode: 'simple' | 'detailed' = body.mode === 'detailed' ? 'detailed' : 'simple';

  if (!videoUrl) {
    return NextResponse.json({ error: "No video URL provided" }, { status: 400 });
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const fileManager = new GoogleAIFileManager(geminiKey);
  // gemini-2.5-pro for multi-character tracking, exact dialogue, and
  // multi-cut structure. Flash paraphrases and collapses speakers.
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-pro",
    generationConfig: {
      temperature: 0.15,
      maxOutputTokens: 32768,
      responseMimeType: "application/json",
    },
  });

  let uploadedFileName: string | null = null;

  try {
    // Gemini fileUri must be from its own Files API; hand the raw URL bytes in.
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) {
      return NextResponse.json(
        { error: `Failed to fetch video from URL (${videoResponse.status})` },
        { status: 400 },
      );
    }
    const mimeType = videoResponse.headers.get("content-type") || "video/mp4";
    const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());

    const upload = await fileManager.uploadFile(videoBuffer, {
      mimeType,
      displayName: `deconstruct-${Date.now()}.mp4`,
    });
    uploadedFileName = upload.file.name;

    let fileMeta = upload.file;
    const pollStart = Date.now();
    while (fileMeta.state === FileState.PROCESSING) {
      if (Date.now() - pollStart > 120_000) {
        throw new Error("Gemini took too long to process the video");
      }
      await new Promise((r) => setTimeout(r, 2000));
      fileMeta = await fileManager.getFile(uploadedFileName.replace(/^files\//, ""));
    }
    if (fileMeta.state !== FileState.ACTIVE) {
      throw new Error(`Gemini file processing failed: ${fileMeta.state}`);
    }

    const videoPart = {
      fileData: {
        mimeType: fileMeta.mimeType,
        fileUri: fileMeta.uri,
      },
    };

    const maxScenes = mode === 'simple' ? 4 : 10;
    const promptText = SCENE_ANALYSIS_PROMPT.replace('{{MAX_SCENES}}', String(maxScenes));

    const result = await model.generateContent([
      { text: promptText },
      videoPart,
    ]);

    const responseText = result.response.text();
    // responseMimeType: "application/json" should strip markdown fences, but
    // some prompts/models still wrap the payload — tolerate both.
    const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/) ||
                      responseText.match(/```\s*([\s\S]*?)\s*```/);
    const jsonStr = (jsonMatch ? jsonMatch[1] : responseText).trim();

    let analysis: GeminiAnalysis;
    try {
      analysis = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error("[deconstruct-workflow] JSON parse failed. Raw:", jsonStr.slice(0, 500));
      throw new Error(`Model did not return valid JSON: ${parseErr instanceof Error ? parseErr.message : String(parseErr)}`);
    }

    if (!analysis.scenes || analysis.scenes.length === 0) {
      return NextResponse.json(
        { error: "Could not detect any scenes in the video" },
        { status: 400 },
      );
    }

    const workflowJson =
      mode === 'simple' ? generateWorkflowJSONSimple(analysis) : generateWorkflowJSON(analysis);

    return NextResponse.json({
      success: true,
      workflowJson,
      sceneCount: analysis.scenes.length,
      totalDuration: analysis.totalDuration,
      aspectRatio: analysis.aspectRatio,
      format: analysis.format,
      characters: analysis.characters?.map((c) => ({
        id: c.id,
        voiceTag: c.voiceTag,
        shortName: c.shortName,
      })),
      captionStyle: analysis.captionStyle,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[deconstruct-workflow] Failed:", msg);
    return NextResponse.json(
      { error: `Video analysis failed: ${msg}` },
      { status: 500 },
    );
  } finally {
    if (uploadedFileName) {
      const id = uploadedFileName.replace(/^files\//, "");
      fileManager.deleteFile(id).catch(() => {});
    }
  }
}

export const POST = protectedApi(handlePost);

// Gemini 2.5 Pro video analysis on 30s+ clips can take 60-180s
export const maxDuration = 300;
