#!/usr/bin/env npx tsx
/**
 * Create Test User Script
 * Creates a test user for API testing using the service role key
 */

import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { resolve } from "path";
import { randomBytes } from "crypto";

config({ path: resolve(process.cwd(), ".env.local") });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

// Credentials come from the environment. Never hardcode a password here:
// this repo is public and a fixed password would be a known login on any
// deployed instance where the script was run.
const TEST_EMAIL = process.env.TEST_EMAIL || "test@example.com";
const PASSWORD_FROM_ENV = Boolean(process.env.TEST_PASSWORD);
const TEST_PASSWORD = process.env.TEST_PASSWORD || randomBytes(18).toString("base64url");

async function createTestUser() {
  console.log("🔧 Creating test user...\n");

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Check if user exists
  const { data: existingUsers } = await supabase.auth.admin.listUsers();
  const existingUser = existingUsers?.users?.find((u) => u.email === TEST_EMAIL);

  if (existingUser) {
    console.log(`✅ Test user already exists: ${existingUser.id}`);
    console.log(`   Email: ${TEST_EMAIL}`);
    console.log("   Password unchanged (set TEST_PASSWORD to the one you used when creating it).");

    // Generate a session for testing
    const { data, error } = await supabase.auth.admin.generateLink({
      type: "magiclink",
      email: TEST_EMAIL,
    });

    if (error) console.error("⚠️  Could not generate magic link:", error.message);
    if (data?.properties?.hashed_token) {
      console.log("\n🎟️  Magic link generated. To run API tests, export:");
      console.log(`   TEST_EMAIL=${TEST_EMAIL}`);
      console.log("   TEST_PASSWORD=<the password for this user>");
    }
    return;
  }

  // Create new user
  const { data, error } = await supabase.auth.admin.createUser({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    email_confirm: true,
  });

  if (error) {
    console.error("❌ Error creating user:", error.message);
    process.exit(1);
  }

  console.log(`✅ Created test user: ${data.user?.id}`);
  console.log(`   Email: ${TEST_EMAIL}`);
  if (PASSWORD_FROM_ENV) {
    console.log("   Password: (from TEST_PASSWORD)");
  } else {
    // Printed once. It is not stored anywhere else.
    console.log(`   Generated password (shown once, save it now): ${TEST_PASSWORD}`);
  }
  console.log("\n🎟️  Add to your shell to run tests:");
  console.log(`   export TEST_EMAIL="${TEST_EMAIL}"`);
  console.log('   export TEST_PASSWORD=<password above>');
}

createTestUser().catch(console.error);
