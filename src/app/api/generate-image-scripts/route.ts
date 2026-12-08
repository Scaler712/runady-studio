import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB } from '@/lib/api-keys';

export const POST = protectedApi(async (req: AuthenticatedRequest) => {
  try {
    // Get user's Anthropic API key
    const userKeys = await getUserApiKeysFromDB(req.userId);
    const anthropicKey = userKeys?.anthropic;

    if (!anthropicKey) {
      return NextResponse.json(
        { error: 'Anthropic API key not configured. Please add your Claude API key in Settings.' },
        { status: 400 }
      );
    }

    const anthropic = new Anthropic({ apiKey: anthropicKey });

    const body = await req.json();
    const {
      businessName,
      businessType,
      businessDescription,
      targetAudience,
      uniqueValueProposition,
      toneOfVoice,
      serviceName,
      serviceDescription,
      productName,
      productDescription,
      existingHeadlines = [],
      existingCtas = [],
    } = body;

    if (!businessDescription) {
      return NextResponse.json(
        { error: 'Business description is required' },
        { status: 400 }
      );
    }

    const systemPrompt = `You are an expert direct response copywriter specializing in high-converting ad creatives. Your copy is punchy, scroll-stopping, and drives action. You understand marketing psychology and what makes people click.

You write in a ${toneOfVoice || 'professional'} tone.

RULES:
- Headlines should be 3-8 words, punchy and benefit-focused
- Subheadlines should expand on the headline, 5-15 words
- CTAs should be action-oriented, 2-5 words
- Callouts should create urgency or highlight key benefits, 2-6 words
- Avoid cliches and generic marketing speak
- Focus on specific outcomes and transformations
- Use power words that trigger emotion`;

    const userPrompt = `Generate ad copy variations for:

BUSINESS: ${businessName || 'Client'}
TYPE: ${businessType === 'service' ? 'Service-based' : 'Product-based'}
${businessType === 'service' 
  ? `SERVICE: ${serviceName || 'N/A'}\nSERVICE DESCRIPTION: ${serviceDescription || 'N/A'}`
  : `PRODUCT: ${productName || 'N/A'}\nPRODUCT DESCRIPTION: ${productDescription || 'N/A'}`
}
BUSINESS DESCRIPTION: ${businessDescription}
TARGET AUDIENCE: ${targetAudience || 'General audience'}
UNIQUE VALUE: ${uniqueValueProposition || 'N/A'}

${existingHeadlines.length > 0 ? `EXISTING HEADLINES (avoid duplicates): ${existingHeadlines.join(', ')}` : ''}
${existingCtas.length > 0 ? `EXISTING CTAs (avoid duplicates): ${existingCtas.join(', ')}` : ''}

Generate EXACTLY:
- 5 unique headlines
- 5 unique subheadlines  
- 5 unique CTAs
- 5 unique callouts

Return ONLY valid JSON in this exact format:
{
  "headlines": ["headline1", "headline2", "headline3", "headline4", "headline5"],
  "subheadlines": ["sub1", "sub2", "sub3", "sub4", "sub5"],
  "ctas": ["cta1", "cta2", "cta3", "cta4", "cta5"],
  "callouts": ["callout1", "callout2", "callout3", "callout4", "callout5"]
}`;
    {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: userPrompt,
          },
        ],
        system: systemPrompt,
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type');
      }

      // Parse the JSON response
      const jsonMatch = content.text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Could not parse JSON from response');
      }

      const result = JSON.parse(jsonMatch[0]);

      return NextResponse.json(result);
    }
  } catch (error) {
    console.error('Error generating image scripts:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate scripts' },
      { status: 500 }
    );
  }
});
