import { NextResponse } from "next/server";
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { getUserApiKeysFromDB, requireApiKey } from "@/lib/api-keys";

export const maxDuration = 60;

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "Missing file" },
        { status: 400 }
      );
    }

    // Get user's FAL API key from database
    const userKeys = await getUserApiKeysFromDB(request.userId);
    const falResult = requireApiKey(userKeys, "fal", "FAL.ai");

    if (!falResult.valid) {
      return NextResponse.json(
        { error: falResult.error },
        { status: 400 }
      );
    }

    // Get presigned URL from FAL
    const initiateResponse = await fetch("https://rest.alpha.fal.ai/storage/upload/initiate", {
      method: "POST",
      headers: {
        "Authorization": `Key ${falResult.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        file_name: file.name,
        content_type: file.type || "application/octet-stream",
      }),
    });

    if (!initiateResponse.ok) {
      const errorText = await initiateResponse.text();
      console.error("FAL initiate error:", initiateResponse.status, errorText, "key prefix:", falResult.key?.substring(0, 8));
      return NextResponse.json(
        { error: `Upload initiate failed: ${initiateResponse.status} - ${errorText}` },
        { status: initiateResponse.status }
      );
    }

    const { upload_url, file_url } = await initiateResponse.json();

    // Upload file to presigned URL
    const bytes = await file.arrayBuffer();
    const uploadResponse = await fetch(upload_url, {
      method: "PUT",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
      },
      body: bytes,
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      console.error("FAL upload error:", uploadResponse.status, errorText);
      return NextResponse.json(
        { error: `Upload failed: ${uploadResponse.status}` },
        { status: uploadResponse.status }
      );
    }

    return NextResponse.json({ url: file_url });
  } catch (error) {
    console.error("FAL upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
});
