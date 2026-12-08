import { NextResponse } from "next/server";
import { getOpenAIClient, MODELS } from "@/lib/openai";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

interface AnalyzeImageRequest {
  image: string; // base64 encoded image
}

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const body: AnalyzeImageRequest = await request.json();
    const { image } = body;

    if (!image) {
      return NextResponse.json(
        { error: "Image is required" },
        { status: 400 }
      );
    }
    {
      const openai = getOpenAIClient();

      // Determine if the image is a data URL or raw base64
      let imageUrl: string;
      if (image.startsWith("data:")) {
        imageUrl = image;
      } else {
        // Assume it's a raw base64 string, default to JPEG
        imageUrl = `data:image/jpeg;base64,${image}`;
      }

      const completion = await openai.chat.completions.create({
        model: MODELS.GPT4O,
        messages: [
          {
            role: "system",
            content: `You are a product analyst specializing in visual descriptions for video production.
Your task is to analyze product images and generate detailed visual descriptions that can be used in AI video generation prompts.

Focus on:
- Physical appearance (color, shape, size, texture, materials)
- Key visual features and distinguishing characteristics
- How the product might be held, displayed, or demonstrated
- The overall aesthetic and style of the product
- Any visible branding or design elements

Generate a concise but detailed description (2-4 sentences) that captures the essence of the product visually.
This description will be used to help an AI video model accurately represent the product.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this product image and provide a detailed visual description for video production purposes.",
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
        max_tokens: 500,
      });

      const description = completion.choices[0]?.message?.content;

      if (!description) {
        throw new Error("No response from OpenAI");
      }

      return NextResponse.json({ description: description.trim() });
    }
  } catch (error) {
    console.error("Error analyzing image:", error);

    // Check for specific OpenAI errors
    if (error instanceof Error) {
      if (error.message.includes("Could not process image")) {
        return NextResponse.json(
          { error: "Could not process the image. Please ensure it's a valid image file." },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { error: "Failed to analyze image" },
      { status: 500 }
    );
  }
});
