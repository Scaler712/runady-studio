import { NextRequest, NextResponse } from "next/server";
import { kieAiClient } from "@/lib/kie-ai";
import { publicApi } from '@/lib/api-utils';

export const POST = publicApi(async (request: NextRequest) => {
  try {
    const body = await request.json();
    
    console.log("=== KIE.AI CALLBACK RECEIVED ===");
    console.log("Task ID:", body.taskId);
    console.log("Status:", body.state);
    console.log("Model:", body.model);
    console.log("Timestamp:", new Date().toISOString());
    
    if (body.state === 'success' && body.resultJson) {
      try {
        const resultData = JSON.parse(body.resultJson);
        if (resultData.resultUrls && Array.isArray(resultData.resultUrls)) {
          console.log("Video URLs:", resultData.resultUrls);
        }
      } catch (error) {
        console.warn("Failed to parse resultJson:", error);
      }
    } else if (body.state === 'fail') {
      console.log("Generation failed:", body.failMsg);
    }
    
    console.log("=== END CALLBACK ===");

    // You could store the result in a database here
    // or trigger real-time updates via WebSocket
    
    return NextResponse.json({ 
      message: "Callback received successfully",
      taskId: body.taskId,
      status: body.state 
    });

  } catch (error) {
    console.error("Error processing callback:", error);
    return NextResponse.json(
      { error: "Failed to process callback" },
      { status: 500 }
    );
  }
});
