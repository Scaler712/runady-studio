import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { protectedApi, validateBody } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB } from '@/lib/api-keys';
import { generateHooksLegacySchema } from '@/lib/validations';

type HookType = 'pain' | 'benefit' | 'fomo' | 'question' | 'story';

const HOOK_PROMPTS: Record<HookType, string> = {
  pain: `Generate pain point hooks that address frustrations, problems, and struggles the target audience faces. 
These should make the viewer feel understood and create an emotional connection through shared frustration.
Examples of pain point hooks:
- "Tired of spending 8 hours editing one video?"
- "Why does everyone else seem to have it figured out?"
- "I wasted 6 months doing this the wrong way..."`,

  benefit: `Generate benefit-focused hooks that highlight positive outcomes, transformations, and results.
These should paint a picture of what's possible and create desire for the outcome.
Examples of benefit hooks:
- "What if you could create 50 videos in 1 hour?"
- "This one change doubled my engagement overnight"
- "Here's how I went from 0 to 100K followers in 3 months"`,

  fomo: `Generate FOMO (Fear Of Missing Out) hooks that create urgency and scarcity.
These should make the viewer feel like they're missing out on something important.
Examples of FOMO hooks:
- "Your competitors are already doing this..."
- "Everyone's talking about this and you're not using it"
- "This strategy won't work forever - here's why you need to start now"`,

  question: `Generate question-based hooks that engage curiosity and make viewers want to know the answer.
These should be thought-provoking and create an open loop in the viewer's mind.
Examples of question hooks:
- "Why are faceless accounts outperforming creators who show their face?"
- "What do successful content creators know that you don't?"
- "Have you ever wondered why some videos go viral and yours don't?"`,

  story: `Generate story-based hooks that start a personal narrative or anecdote.
These should feel authentic, relatable, and make the viewer want to hear what happens next.
Examples of story hooks:
- "Last month I was struggling to get any views, then I discovered..."
- "I almost gave up on content creation until this happened"
- "6 months ago I was working a 9-5 I hated. Here's what changed..."`,
};

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    // Get user's OpenAI API key
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const openaiKey = userKeys?.openai;

    if (!openaiKey) {
      return NextResponse.json(
        { error: 'OpenAI API key not configured. Please add your API key in Settings.' },
        { status: 400 }
      );
    }

    const openai = new OpenAI({ apiKey: openaiKey });

    const { productDescription, targetAudience, hookTypes, hooksPerType } = await validateBody(request, generateHooksLegacySchema);
    {
      const allHooks: { type: HookType; text: string }[] = [];

      // Generate hooks for each selected type
      for (const hookType of hookTypes as HookType[]) {
        const systemPrompt = `You are an expert copywriter specializing in social media hooks for TikTok, Instagram Reels, and YouTube Shorts.
Your hooks are punchy, attention-grabbing, and designed to stop the scroll in the first 1-3 seconds.

${HOOK_PROMPTS[hookType]}

Rules:
- Keep hooks under 15 words when possible
- Use natural, conversational language
- Include emotional triggers
- Avoid generic or cliché phrases
- Make each hook unique and different from others
- Use "you" and "your" to speak directly to the viewer
- Add relevant emojis sparingly (1-2 max per hook)`;

        const userPrompt = `Generate ${hooksPerType} unique ${hookType} hooks for the following:

Product/Niche: ${productDescription}
${targetAudience ? `Target Audience: ${targetAudience}` : ''}

Return ONLY the hooks, one per line. No numbering, no explanations, just the hook text.`;

        const response = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.9,
          max_tokens: 1500,
        });

        const content = response.choices[0]?.message?.content || '';
        const hooks = content
          .split('\n')
          .map(line => line.trim())
          .filter(line => line.length > 0 && !line.match(/^\d+\./))
          .slice(0, hooksPerType);

        hooks.forEach(text => {
          allHooks.push({ type: hookType, text });
        });
      }

      return NextResponse.json({ hooks: allHooks });
    }
  } catch (error) {
    console.error('Error generating hooks:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate hooks' },
      { status: 500 }
    );
  }
});
