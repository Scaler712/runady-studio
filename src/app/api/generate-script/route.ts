import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { protectedApi, validateBody, ApiError } from "@/lib/api-utils";
import { generateScriptSchema } from "@/lib/validations";
import { AuthenticatedRequest } from "@/lib/api-auth";
import { buildGuardrailsPrompt, mergeGuardrails } from "@/lib/brand-guardrails";
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

// Script templates for UGC ads
const SCRIPT_TEMPLATES = {
  "problem-solution": {
    name: "Problem-Solution",
    description: "Relatable problem + solution reveal",
    structure: `Hook: "You know how [relatable problem]? Here's [solution]"
Body: Describe the struggle, build empathy
Solution: Introduce product/solution naturally
CTA: Clear next step`,
    example: `"You know how you can never fall asleep at night? I found something that changed everything. I used to lie awake for hours, mind racing, dreading the morning alarm. Then a friend recommended this... [product]. Within days, I was falling asleep in minutes. If you're tired of counting sheep, try it."`,
  },
  "personal-transformation": {
    name: "Personal Transformation",
    description: "Before/after personal journey",
    structure: `Hook: "I [past state]. Now I [current state]. Here's how."
Body: Describe the transformation journey
Evidence: Show proof of change
CTA: Inspire action`,
    example: `"I used to dread looking in the mirror. Now I can't stop smiling at my reflection. Here's what changed. After years of trying every product out there, I finally found [product]. It's not magic, but the results speak for themselves. If you're where I was, give it a shot."`,
  },
  "social-proof": {
    name: "Social Proof",
    description: "Numbers and testimonials",
    structure: `Hook: "[Number] people [achieved result] with [product]"
Body: Build credibility with specifics
Evidence: Share results/testimonials
CTA: Join the community`,
    example: `"38,000 people fixed their skin with this. I was skeptical too, but the reviews don't lie. After 2 weeks, I understood why everyone's talking about it. My skin has never looked better. Join the 38,000 and see for yourself."`,
  },
  "curiosity-gap": {
    name: "Curiosity Gap",
    description: "Reveal unexpected truth",
    structure: `Hook: "There's a reason [problem happens], and it's not what you think"
Body: Build mystery and intrigue
Reveal: Share the unexpected insight
CTA: Offer the solution`,
    example: `"There's a reason you can't lose weight, and it has nothing to do with your diet. I know, shocking right? Turns out, it's all about [insight]. Once I learned this, everything clicked. Here's what actually works..."`,
  },
  "urgency": {
    name: "Urgency Lead",
    description: "Time-sensitive action driver",
    structure: `Hook: "[Negative consequence] the longer you wait"
Body: Explain the stakes
Evidence: Show what happens with action
CTA: Act now`,
    example: `"Your skin problems get worse the longer you wait. Watch this. Every day you don't address it, the damage compounds. I waited too long, but it's not too late for you. This is what finally worked for me..."`,
  },
  "simplicity": {
    name: "Simplicity Lead",
    description: "Easy solution, no barriers",
    structure: `Hook: "[Desired result]. No [common barriers]. Just [simple solution]."
Body: Emphasize ease and simplicity
Proof: Show effortless results
CTA: Try it now`,
    example: `"Clear skin in 30 days. No expensive treatments. No complicated routines. Just this. I was spending hundreds on products that didn't work. Then I found this simple solution. One product, twice a day. That's it."`,
  },
  "tutorial": {
    name: "How-To Tutorial",
    description: "Step-by-step guide",
    structure: `Hook: "Here's exactly how I [achieved result]"
Step 1: First action
Step 2: Second action
Step 3: Third action
Result: Show outcome`,
    example: `"Here's exactly how I get my skin glowing every morning. Step one: I cleanse with [product]. Step two: I apply this serum. Step three: Moisturize and protect. That's it. Three steps, five minutes, and I'm ready for the day."`,
  },
  "review": {
    name: "Honest Review",
    description: "Authentic product review",
    structure: `Hook: "I've been using [product] for [time]. Here's my honest review."
Pros: What you love
Cons: Minor drawbacks (builds trust)
Verdict: Overall recommendation`,
    example: `"I've been using this for 6 months now. Here's my honest review. The good: it actually works, it's affordable, and it's easy to use. The not-so-good: the packaging could be better. But overall? This is a game-changer. Would I recommend it? Absolutely."`,
  },
};

const HOOK_FRAMEWORKS = [
  { type: "problem-solution", template: 'You know how [problem]? Here\'s [solution]' },
  { type: "social-proof", template: '[Number] people [achieved result] with [this]' },
  { type: "curiosity-gap", template: 'There\'s a reason [problem], and it\'s not what you think' },
  { type: "urgency", template: '[Problem] gets worse the longer you wait' },
  { type: "transformation", template: 'I [past state]. Now I [current state]. Here\'s how.' },
  { type: "authority-challenge", template: '[Authority] doesn\'t want you to know this' },
  { type: "time-specific", template: 'If you\'re [specific situation], you need this' },
  { type: "simplicity", template: '[Result]. No [barriers]. Just [solution].' },
];

async function fetchWebsiteContent(url: string): Promise<string> {
  try {
    // Use a simple fetch to get page content
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Runady/1.0)',
      },
    });
    
    if (!response.ok) {
      return `Could not fetch website: ${response.status}`;
    }
    
    const html = await response.text();
    
    // Extract text content from HTML (basic extraction)
    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 8000); // Limit to ~8k chars
    
    return textContent;
  } catch (error) {
    return `Failed to fetch website: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

async function handlePost(request: AuthenticatedRequest) {
  const body = await validateBody(request, generateScriptSchema);
  const {
    product,
    productDescription,
    targetAudience,
    tone,
    template,
    duration,
    hooks,
    customInstructions,
    websiteUrl,
    guardrails,
  } = body;

  // Build guardrails prompt if provided
  const guardrailsPrompt = guardrails
    ? buildGuardrailsPrompt(mergeGuardrails(guardrails))
    : "";

  // BYOK: Get Anthropic key from user's stored keys
  const userKeys = await getUserApiKeysFromDB(request.userId);
  const anthropicKeyResult = requireApiKey(userKeys, 'anthropic', 'Anthropic');
  if (!anthropicKeyResult.valid) {
    throw new ApiError(anthropicKeyResult.error, 400);
  }

  const anthropic = new Anthropic({
    apiKey: anthropicKeyResult.key,
  });

  const selectedTemplate =
    SCRIPT_TEMPLATES[template as keyof typeof SCRIPT_TEMPLATES] || SCRIPT_TEMPLATES["problem-solution"];

    // Fetch website content if URL provided
    let websiteContext = "";
    if (websiteUrl) {
      const websiteContent = await fetchWebsiteContent(websiteUrl);
      websiteContext = `\n\nWEBSITE RESEARCH:
The following is content extracted from ${websiteUrl}:
---
${websiteContent}
---
Use this information to understand the product/service, brand voice, key features, benefits, and unique selling points. Incorporate relevant details into the script.`;
    }

    const systemPrompt = `You are an expert UGC script writer. You create authentic, high-converting video scripts that feel natural and relatable.

Your scripts:
- Sound conversational, not scripted
- Use specific details, not generic claims
- Include emotional triggers and relatability
- Have clear hooks that stop the scroll
- Build trust through authenticity
- End with clear calls-to-action

Script Structure for ${selectedTemplate.name}:
${selectedTemplate.structure}

Example:
${selectedTemplate.example}

Hook Frameworks to use:
${HOOK_FRAMEWORKS.map(h => `- ${h.type}: "${h.template}"`).join('\n')}

Guidelines:
- Target duration: ${duration || 30} seconds (approximately ${Math.round((duration || 30) * 2.5)} words)
- Tone: ${tone || 'authentic and conversational'}
- Target audience: ${targetAudience || 'general'}
- Keep it natural - no corporate speak
- Include natural pauses and emphasis points marked with [pause] or *emphasis*
${websiteContext}
${guardrailsPrompt}`;

    const userPrompt = `Generate a UGC video script for the following:

Product/Topic: ${product || 'General product'}
Description: ${productDescription || 'A product that solves a common problem'}
Target Audience: ${targetAudience || 'General consumers'}
Tone: ${tone || 'Authentic, conversational, relatable'}
Duration: ${duration || 30} seconds
Template Style: ${selectedTemplate.name}
${hooks ? `Use these hooks as inspiration: ${hooks}` : ''}
${customInstructions ? `Additional instructions: ${customInstructions}` : ''}

Please generate:
1. **Main Script** - The complete spoken script with timing markers
2. **Hook Variations** - 5 alternative opening hooks using different frameworks
3. **Visual Cues** - Brief notes on what should be happening visually
4. **Performance Notes** - Energy level, tone shifts, and delivery tips

Format the output in clear sections with markdown.`;

    // Deduct credits before API call (auto-refund on failure)
    {
      const message = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      });

      const content = message.content[0];
      if (content.type !== "text") {
        throw new Error("Unexpected response type");
      }

      return NextResponse.json({
        script: content.text,
        template: selectedTemplate.name,
        duration,
        hooks: HOOK_FRAMEWORKS.slice(0, 5).map((h) => h.template),
      });
    }
}

export const POST = protectedApi(handlePost, "aiGeneration");

export const GET = protectedApi(async (_request: AuthenticatedRequest) => {
  return NextResponse.json({
    templates: Object.entries(SCRIPT_TEMPLATES).map(([key, value]) => ({
      id: key,
      name: value.name,
      description: value.description,
    })),
    hooks: HOOK_FRAMEWORKS,
  });
});
