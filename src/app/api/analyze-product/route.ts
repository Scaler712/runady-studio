import { NextResponse } from "next/server";
import { getOpenAIClient, MODELS } from "@/lib/openai";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

// Product analysis result - exported for use in video generation
export interface ProductAnalysis {
  visualDescription: string;
  productAppearance: string;
  suggestedInteractions: string[];
  keyFeatures: string[];
  colorPalette: string;
}

interface AnalyzeProductRequest {
  productName: string;
  productDescription: string;
  productImage?: string; // base64 encoded image
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body: AnalyzeProductRequest = await request.json();
    const { productName, productDescription, productImage } = body;

    if (!productName || !productDescription) {
      return NextResponse.json(
        { error: "Product name and description are required" },
        { status: 400 }
      );
    }
    {
      const openai = getOpenAIClient();

      // If we have an image, use vision to analyze it
      if (productImage) {
        // Determine if the image is a data URL or raw base64
        let imageUrl: string;
        if (productImage.startsWith("data:")) {
          imageUrl = productImage;
        } else if (productImage.startsWith("/")) {
          // It's a local path, skip image analysis
          return await analyzeWithoutImage(openai, productName, productDescription);
        } else {
          imageUrl = `data:image/jpeg;base64,${productImage}`;
        }

        const completion = await openai.chat.completions.create({
          model: MODELS.GPT4O,
          messages: [
            {
              role: "system",
              content: `You are a product analyst specializing in visual analysis for video production.
Analyze the product image and description to generate detailed information that will be used to create an AI-generated advertisement video.

Return a JSON object with the following structure:
{
  "visualDescription": "A 2-3 sentence description of the product's overall appearance for video generation",
  "productAppearance": "Detailed physical description including shape, size, colors, materials, textures",
  "suggestedInteractions": ["Array of 3-5 natural ways a presenter could hold, display, or interact with this product on camera"],
  "keyFeatures": ["Array of 3-5 key visual or functional features to highlight"],
  "colorPalette": "Description of the product's color scheme for visual consistency"
}

Focus on visual elements that would translate well to video content.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Analyze this product for video production:

Product Name: ${productName}

Product Description: ${productDescription}

Please provide a detailed visual analysis.`,
                },
                {
                  type: "image_url",
                  image_url: {
                    url: imageUrl,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          max_tokens: 1000,
          response_format: { type: "json_object" },
        });

        const content = completion.choices[0]?.message?.content;

        if (!content) {
          throw new Error("No response from OpenAI");
        }

        const analysis: ProductAnalysis = JSON.parse(content);
        return NextResponse.json(analysis);
      } else {
        // No image, analyze based on text description only
        return await analyzeWithoutImage(openai, productName, productDescription);
      }
    }
  } catch (error) {
    console.error("Error analyzing product:", error);

    // Return a fallback analysis so the flow can continue
    const fallbackAnalysis: ProductAnalysis = {
      visualDescription: `A ${(await request.json()).productName || "product"} with professional packaging and quality design.`,
      productAppearance: "Clean, modern product design with visible branding.",
      suggestedInteractions: [
        "Hold the product up to camera at eye level",
        "Point to key features on the packaging",
        "Demonstrate the product in use",
      ],
      keyFeatures: ["Quality construction", "Modern design", "User-friendly"],
      colorPalette: "Professional color scheme",
    };

    return NextResponse.json(fallbackAnalysis);
  }
});

async function analyzeWithoutImage(
  openai: ReturnType<typeof getOpenAIClient>,
  productName: string,
  productDescription: string
): Promise<NextResponse> {
  const completion = await openai.chat.completions.create({
    model: MODELS.GPT4O_MINI,
    messages: [
      {
        role: "system",
        content: `You are a product analyst specializing in video production planning.
Based on the product name and description, generate detailed information for creating an advertisement video.

Return a JSON object with the following structure:
{
  "visualDescription": "A 2-3 sentence description of how the product likely appears",
  "productAppearance": "Detailed physical description based on the product type",
  "suggestedInteractions": ["Array of 3-5 natural ways a presenter could showcase this product on camera"],
  "keyFeatures": ["Array of 3-5 key features to highlight based on the description"],
  "colorPalette": "Likely color scheme based on product type and description"
}

Be creative but realistic based on the product category.`,
      },
      {
        role: "user",
        content: `Analyze this product for video production:

Product Name: ${productName}

Product Description: ${productDescription}`,
      },
    ],
    max_tokens: 800,
    response_format: { type: "json_object" },
  });

  const content = completion.choices[0]?.message?.content;

  if (!content) {
    throw new Error("No response from OpenAI");
  }

  const analysis: ProductAnalysis = JSON.parse(content);
  return NextResponse.json(analysis);
}
