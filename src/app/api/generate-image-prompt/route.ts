import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB } from '@/lib/api-keys';

export interface ImagePromptRequest {
  businessName?: string;
  businessType?: 'product' | 'service';
  businessDescription?: string;
  targetAudience?: string;
  uniqueValueProposition?: string;
  brandColors?: string[];
  toneOfVoice?: string;
  styleNotes?: string;
  referenceImages?: string[];
  productName?: string;
  productDescription?: string;
  serviceName?: string;
  serviceDescription?: string;
  headline?: string;
  subheadline?: string;
  cta?: string;
  callout?: string;
  aspectRatio?: string;
  imageStyle?: string;
}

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

    const body: ImagePromptRequest = await req.json();
    const {
      businessName,
      businessType = 'service',
      businessDescription,
      targetAudience,
      uniqueValueProposition,
      brandColors = [],
      toneOfVoice = 'professional',
      styleNotes,
      referenceImages = [],
      productName,
      productDescription,
      serviceName,
      serviceDescription,
      headline,
      subheadline,
      cta,
      callout,
      aspectRatio = '1:1',
      imageStyle = 'lifestyle',
    } = body;

    const systemPrompt = `You are an expert AI image prompt engineer specializing in creating high-converting ad creative prompts. You understand what makes scroll-stopping visuals that pair perfectly with direct response copy.

Your prompts are:
- Highly detailed and specific
- Optimized for AI image generation (Flux, Midjourney-style)
- Focused on emotional resonance with the target audience
- Technically precise (lighting, composition, camera angles)
- Brand-consistent

IMPORTANT: For service-based businesses, you excel at creating compelling visuals WITHOUT showing physical products. You use:
- Lifestyle imagery showing transformation/results
- Abstract concepts that represent benefits
- People experiencing the outcome of the service
- Symbolic imagery that represents the value proposition
- Environmental/contextual shots that evoke the right emotions`;

    const userPrompt = `Create a detailed image generation prompt for an ad creative.

BUSINESS CONTEXT:
- Name: ${businessName || 'Client'}
- Type: ${businessType === 'service' ? 'Service-based (NO physical product)' : 'Product-based'}
${businessType === 'service' 
  ? `- Service: ${serviceName || 'Professional service'}
- Service Description: ${serviceDescription || businessDescription || 'N/A'}`
  : `- Product: ${productName || 'Product'}
- Product Description: ${productDescription || businessDescription || 'N/A'}`
}
- Business Description: ${businessDescription || 'N/A'}
- Target Audience: ${targetAudience || 'General audience'}
- Unique Value: ${uniqueValueProposition || 'N/A'}

BRAND GUIDELINES:
- Tone: ${toneOfVoice}
- Brand Colors: ${brandColors.length > 0 ? brandColors.join(', ') : 'Not specified'}
- Style Notes: ${styleNotes || 'Modern, professional'}
${referenceImages.length > 0 ? `- Reference Style: Consider these as style inspiration (URLs provided for context)` : ''}

TEXT OVERLAY (will be added separately, leave space for):
${headline ? `- Headline: "${headline}"` : '- No headline'}
${subheadline ? `- Subheadline: "${subheadline}"` : ''}
${cta ? `- CTA: "${cta}"` : ''}
${callout ? `- Callout: "${callout}"` : ''}

IMAGE SETTINGS:
- Aspect Ratio: ${aspectRatio}
- Style: ${imageStyle}

Generate a comprehensive image prompt that:
1. Creates a visually striking scene appropriate for ${businessType === 'service' ? 'a service business (no product needed)' : 'showcasing the product'}
2. Leaves appropriate negative space for text overlay
3. Matches the brand tone and colors
4. Appeals to the target audience
5. Supports the ad copy emotionally

Return ONLY valid JSON in this exact format:
{
  "prompt": "The complete, detailed image generation prompt",
  "negative_prompt": "What to avoid in the image",
  "style_tags": ["tag1", "tag2", "tag3"],
  "composition_notes": "Brief notes on composition and text placement",
  "color_guidance": "Specific color recommendations"
}`;
    {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2048,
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
    console.error('Error generating image prompt:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate image prompt' },
      { status: 500 }
    );
  }
});
