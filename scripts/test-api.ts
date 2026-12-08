#!/usr/bin/env npx tsx
/**
 * API Test Script
 * Tests the character, influencer, and voice API routes
 *
 * Usage: npx tsx scripts/test-api.ts
 */

import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { resolve } from "path";
import { randomBytes } from "crypto";

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), ".env.local") });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_ANON_KEY in .env.local");
  process.exit(1);
}
const BASE_URL = "http://localhost:3000";

// Test user credentials - you'll need to sign up first via the app
// Credentials come from the environment (see scripts/create-test-user.ts).
// No fallback password: a fixed one in a public repo is a known login.
const TEST_EMAIL = process.env.TEST_EMAIL || "test@example.com";
if (!process.env.TEST_PASSWORD) {
  const suggested = randomBytes(18).toString("base64url");
  console.error("❌ TEST_PASSWORD is not set.");
  console.error("   Create a user with that password first, e.g.:");
  console.error(`   TEST_PASSWORD=${suggested} npx tsx scripts/create-test-user.ts`);
  process.exit(1);
}
const TEST_PASSWORD: string = process.env.TEST_PASSWORD;

async function getAuthToken(): Promise<string | null> {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // Try to sign in
  const { data, error } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });

  if (error) {
    console.error("Auth error:", error.message);
    console.log("\n💡 To test, first create a user account via the app or update TEST_EMAIL/TEST_PASSWORD env vars");
    return null;
  }

  return data.session?.access_token || null;
}

async function testEndpoint(
  method: string,
  path: string,
  token: string,
  body?: object
): Promise<{ status: number; data: unknown }> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

async function runTests() {
  console.log("🧪 Starting API tests...\n");

  // Get auth token
  console.log("1️⃣ Authenticating...");
  const token = await getAuthToken();
  if (!token) {
    console.log("\n❌ Cannot run tests without authentication");
    process.exit(1);
  }
  console.log("✅ Authenticated successfully\n");

  let influencerId: string | null = null;
  let characterId: string | null = null;

  // Test: List Influencers
  console.log("2️⃣ Testing GET /api/influencers...");
  const listInfluencers = await testEndpoint("GET", "/api/influencers", token);
  console.log(`   Status: ${listInfluencers.status}`);
  if (listInfluencers.status === 200) {
    const influencers = listInfluencers.data as { data?: Array<{ id: string }> };
    if (influencers.data && influencers.data.length > 0) {
      influencerId = influencers.data[0].id;
      console.log(`   Found ${influencers.data.length} influencer(s)`);
      console.log(`   Using influencer ID: ${influencerId}`);
    } else {
      console.log("   No influencers found - creating one...");
    }
  } else {
    console.log("   Response:", JSON.stringify(listInfluencers.data).slice(0, 200));
  }
  console.log();

  // Test: Create Influencer (if none exist)
  if (!influencerId) {
    console.log("3️⃣ Testing POST /api/influencers...");
    const createInfluencer = await testEndpoint("POST", "/api/influencers", token, {
      name: "Test Influencer",
      niche: "tech",
      subNiche: "gadgets",
      targetAudience: "tech enthusiasts",
    });
    console.log(`   Status: ${createInfluencer.status}`);
    if (createInfluencer.status === 200 || createInfluencer.status === 201) {
      const result = createInfluencer.data as { data?: { id: string } };
      influencerId = result.data?.id || null;
      console.log(`   Created influencer ID: ${influencerId}`);
    } else {
      console.log("   Response:", JSON.stringify(createInfluencer.data).slice(0, 300));
    }
    console.log();
  }

  if (!influencerId) {
    console.log("❌ Cannot continue without an influencer");
    process.exit(1);
  }

  // Test: Get Single Influencer
  console.log(`4️⃣ Testing GET /api/influencers/${influencerId}...`);
  const getInfluencer = await testEndpoint("GET", `/api/influencers/${influencerId}`, token);
  console.log(`   Status: ${getInfluencer.status}`);
  if (getInfluencer.status !== 200) {
    console.log("   Response:", JSON.stringify(getInfluencer.data).slice(0, 200));
  } else {
    console.log("   ✅ Influencer retrieved successfully");
  }
  console.log();

  // Test: List Characters
  console.log("5️⃣ Testing GET /api/characters...");
  const listCharacters = await testEndpoint("GET", "/api/characters", token);
  console.log(`   Status: ${listCharacters.status}`);
  if (listCharacters.status === 200) {
    const characters = listCharacters.data as { data?: Array<{ id: string }> };
    if (characters.data && characters.data.length > 0) {
      characterId = characters.data[0].id;
      console.log(`   Found ${characters.data.length} character(s)`);
    } else {
      console.log("   No characters found");
    }
  } else {
    console.log("   Response:", JSON.stringify(listCharacters.data).slice(0, 200));
  }
  console.log();

  // Test: Create Character
  console.log("6️⃣ Testing POST /api/characters...");
  const createCharacter = await testEndpoint("POST", "/api/characters", token, {
    influencerId,
    name: "Test Character",
    appearance: {
      ageRange: "25-30",
      gender: "female",
      ethnicity: "Asian",
      bodyType: "athletic",
      hairColor: "black",
      hairStyle: "long straight",
      eyeColor: "brown",
      facialFeatures: "defined cheekbones",
      height: "5'6\"",
      distinctiveFeatures: "small mole on left cheek",
      clothingStyle: "casual chic",
      colorPalette: "earth tones",
    },
    personality: {
      traits: ["confident", "friendly", "knowledgeable"],
      speakingStyle: "conversational",
      mannerisms: ["hand gestures while explaining"],
    },
    background: {
      origin: "Tech startup founder",
      expertise: ["product reviews", "tech trends"],
      achievements: ["100K followers", "featured in TechCrunch"],
    },
  });
  console.log(`   Status: ${createCharacter.status}`);
  if (createCharacter.status === 200 || createCharacter.status === 201) {
    const result = createCharacter.data as { data?: { id: string } };
    characterId = result.data?.id || null;
    console.log(`   Created character ID: ${characterId}`);
  } else {
    console.log("   Response:", JSON.stringify(createCharacter.data).slice(0, 300));
  }
  console.log();

  // Test: List Voices
  console.log("7️⃣ Testing GET /api/voices...");
  const listVoices = await testEndpoint("GET", "/api/voices", token);
  console.log(`   Status: ${listVoices.status}`);
  if (listVoices.status === 200) {
    const voices = listVoices.data as { data?: unknown[] };
    console.log(`   Found ${voices.data?.length || 0} voice(s)`);
  } else {
    console.log("   Response:", JSON.stringify(listVoices.data).slice(0, 200));
  }
  console.log();

  // Summary
  console.log("📊 Test Summary:");
  console.log("================");
  console.log(`   Influencer ID: ${influencerId || "N/A"}`);
  console.log(`   Character ID: ${characterId || "N/A"}`);
  console.log("\n✅ API tests completed!");
}

runTests().catch(console.error);
