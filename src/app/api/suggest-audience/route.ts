import { NextResponse } from "next/server";
import { getOpenAIClient, MODELS } from "@/lib/openai";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

interface SuggestAudienceRequest {
  productName: string;
  productDescription: string;
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body: SuggestAudienceRequest = await request.json();
    const { productName, productDescription } = body;

    if (!productName || !productDescription) {
      return NextResponse.json(
        { error: "Product name and description are required" },
        { status: 400 }
      );
    }
    {
      const openai = getOpenAIClient();

      const completion = await openai.chat.completions.create({
        model: MODELS.GPT4O_MINI,
        messages: [
          {
            role: "system",
            content: `You are a marketing expert who helps identify target audiences for products.
Generate concise, specific target audience segments that would be interested in the given product.
Return exactly 5 audience suggestions as a JSON array of strings.
Each suggestion should be 2-4 words, like "outdoor enthusiasts", "busy professionals", "fitness lovers", "tech-savvy millennials", etc.
Only return the JSON array, no other text.`,
          },
          {
            role: "user",
            content: `Product Name: ${productName}

Product Description: ${productDescription}

Generate 5 target audience suggestions for this product.`,
          },
        ],
        max_tokens: 200,
        temperature: 0.7,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0]?.message?.content;

      if (!content) {
        throw new Error("No response from OpenAI");
      }

      // Parse the JSON response
      const parsed = JSON.parse(content);
      const suggestions: string[] = parsed.suggestions || parsed.audiences || [];

      // Ensure we have exactly 5 suggestions
      const finalSuggestions = suggestions.slice(0, 5);

      return NextResponse.json({ suggestions: finalSuggestions });
    }
  } catch (error) {
    console.error("Error suggesting audience:", error);
    return NextResponse.json(
      { error: "Failed to generate audience suggestions" },
      { status: 500 }
    );
  }
});
