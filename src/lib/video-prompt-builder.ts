import type { Influencer } from "./influencers";
import type { ProductAnalysis } from "@/app/api/analyze-product/route";
import type { AspectRatio, Duration } from "@/types";
import { buildAudioDirection } from "./prompt-acoustics";
import { ensureUgcVocabulary, stripCinematicTerms } from "./prompt-sanitizer";

interface VideoPromptParams {
  influencer: Influencer;
  productAnalysis: ProductAnalysis;
  productName: string;
  script: string;
  aspectRatio: AspectRatio;
  duration: Duration;
  productImageUrl?: string;
}

/**
 * Builds a comprehensive video prompt based on influencer and product details
 */
export function buildVideoPrompt(params: VideoPromptParams): string {
  const { influencer, productAnalysis, productName, script, aspectRatio, duration } = params;

  const { characterDescription, defaultScene, styleKeywords } = influencer;

  const characterSection = stripCinematicTerms(`
PRESENTER:
- Physical appearance: ${characterDescription.physicalAppearance}
- Clothing: ${characterDescription.clothing}
- Demeanor: ${characterDescription.demeanor}
- Voice quality: ${characterDescription.voiceDescription}
`.trim()).sanitized;

  const sceneSection = stripCinematicTerms(`
SCENE:
- Setting: ${defaultScene.setting}
- Lighting: ${defaultScene.lighting}
- Atmosphere: ${defaultScene.atmosphere}
`.trim()).sanitized;

  const audioSection = buildAudioDirection(
    defaultScene.setting,
    [
      characterDescription.physicalAppearance,
      characterDescription.demeanor,
      characterDescription.voiceDescription,
    ].join(" "),
  );

  const productSection = stripCinematicTerms(`
PRODUCT BEING PRESENTED:
- Product name: ${productName}
- Visual description: ${productAnalysis.visualDescription}
- Physical appearance: ${productAnalysis.productAppearance}
- Key features to highlight: ${productAnalysis.keyFeatures.join(", ")}
- Color palette: ${productAnalysis.colorPalette}
`.trim()).sanitized;

  const interactionSection = stripCinematicTerms(`
SUGGESTED ACTIONS:
${productAnalysis.suggestedInteractions.map((action, i) => `${i + 1}. ${action}`).join("\n")}
`.trim()).sanitized;

  // The script is user-authored; splice in verbatim without sanitization.
  const scriptSection = `
SCRIPT/DIALOGUE:
The presenter delivers the following message naturally, as if speaking to a friend:
"${script}"
`.trim();

  const technicalSection = stripCinematicTerms(`
TECHNICAL REQUIREMENTS:
- Aspect ratio: ${aspectRatio} (${getAspectRatioDescription(aspectRatio)})
- Duration: ${duration} seconds
- Style: UGC (User Generated Content) advertisement — iPhone handheld, natural lighting, slight camera shake
- Camera: Static or small handheld movement, phone-quality feel, no professional rig
- Format: Social media ready, vertical/mobile optimized
`.trim()).sanitized;

  const ugcStyleKeywords = ensureUgcVocabulary(styleKeywords);
  const styleSection = `STYLE KEYWORDS: ${ugcStyleKeywords.join(", ")}`;

  const guidelinesSection = stripCinematicTerms(`
IMPORTANT GUIDELINES:
- The video should feel authentic and natural, not overly produced
- The presenter should speak directly to camera with genuine enthusiasm
- Show natural hand gestures and facial expressions while speaking
- The product should be visible and highlighted during relevant parts of the script
- Maintain consistent lighting and framing throughout
- The overall mood should match a genuine product recommendation from a trusted creator
- Feel: phone-filmed, casual, UGC — not an ad shoot
`.trim()).sanitized;

  const prompt = `
Create a UGC-style social media advertisement video with the following specifications:

${characterSection}

${sceneSection}

${audioSection}

${productSection}

${interactionSection}

${scriptSection}

${technicalSection}

${styleSection}

${guidelinesSection}
`.trim();

  return prompt;
}

/**
 * Builds a storyboard-style prompt with shot-by-shot breakdown
 */
export function buildStoryboardPrompt(params: VideoPromptParams): string {
  const { influencer, productAnalysis, productName, script, duration } = params;

  const { characterDescription, defaultScene } = influencer;

  // Calculate approximate shot durations based on total duration
  const shotCount = Math.ceil(duration / 4); // Roughly 4 seconds per shot
  const scriptWords = script.split(" ");
  const wordsPerShot = Math.ceil(scriptWords.length / shotCount);

  // Build shots — only the non-dialogue wrapper is sanitized; spoken
  // lines are user-authored and passed through untouched.
  const shots: string[] = [];

  const openingShot = stripCinematicTerms(`
SHOT 1 (0-3 seconds) - HOOK:
- ${characterDescription.physicalAppearance}
- Setting: ${defaultScene.setting}
- Action: Presenter looks at camera, begins speaking with energy
- Mood: Attention-grabbing, engaging
`.trim()).sanitized;
  shots.push(
    `${openingShot}\n- Dialogue: "${scriptWords.slice(0, wordsPerShot).join(" ")}..."`,
  );

  const middleShotCount = Math.max(1, shotCount - 2);
  for (let i = 0; i < middleShotCount; i++) {
    const startWord = wordsPerShot * (i + 1);
    const endWord = wordsPerShot * (i + 2);
    const shotDialogue = scriptWords.slice(startWord, endWord).join(" ");

    const shotWrapper = stripCinematicTerms(`
SHOT ${i + 2} (${(i + 1) * 4}-${(i + 2) * 4} seconds) - PRODUCT FOCUS:
- Presenter continues speaking naturally
- Action: ${productAnalysis.suggestedInteractions[i % productAnalysis.suggestedInteractions.length] || "Gestures while explaining"}
- Product visible: ${productName} - ${productAnalysis.productAppearance}
- Lighting: ${defaultScene.lighting}
`.trim()).sanitized;
    shots.push(`${shotWrapper}\n- Dialogue: "${shotDialogue}..."`);
  }

  const closingShot = stripCinematicTerms(`
SHOT ${shotCount} (${(shotCount - 1) * 4}-${duration} seconds) - CALL TO ACTION:
- Presenter delivers final message with conviction
- Action: Direct eye contact, slight lean forward for emphasis
- Mood: Confident, persuasive, authentic recommendation
`.trim()).sanitized;
  shots.push(
    `${closingShot}\n- Dialogue: "${scriptWords.slice(-wordsPerShot).join(" ")}"`,
  );

  const audioSection = buildAudioDirection(
    defaultScene.setting,
    [
      characterDescription.physicalAppearance,
      characterDescription.demeanor,
      characterDescription.voiceDescription,
    ].join(" "),
  );

  const ugcStyleKeywords = ensureUgcVocabulary(influencer.styleKeywords);

  const header = stripCinematicTerms(`
Create a UGC-style advertisement video following this storyboard:

OVERALL STYLE:
- Authentic, relatable social media content
- ${ugcStyleKeywords.join(", ")}
- Natural lighting and casual framing

PRESENTER DESCRIPTION:
${characterDescription.physicalAppearance}
${characterDescription.clothing}
${characterDescription.demeanor}

PRODUCT: ${productName}
${productAnalysis.visualDescription}
`.trim()).sanitized;

  const continuity = stripCinematicTerms(`
CONTINUITY NOTES:
- Maintain consistent presenter appearance throughout
- Keep lighting and background consistent
- Natural transitions between shots
- Product visibility should feel organic, not forced
`.trim()).sanitized;

  const prompt = `
${header}

${audioSection}

STORYBOARD:
${shots.join("\n\n")}

${continuity}
`.trim();

  return prompt;
}

function getAspectRatioDescription(aspectRatio: AspectRatio): string {
  switch (aspectRatio) {
    case "9:16":
      return "vertical, mobile-first, ideal for TikTok/Reels/Stories";
    case "16:9":
      return "horizontal, landscape, ideal for YouTube";
    case "1:1":
      return "square, versatile for feed posts";
    default:
      return "standard format";
  }
}
