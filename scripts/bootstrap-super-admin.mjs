#!/usr/bin/env node
/**
 * ==============================================================================
 * AURTWIZ BUSINESS OS — SECURE SUPER ADMIN BOOTSTRAP UTILITY
 * ==============================================================================
 * COMPANY: Aurtwiz Technologies
 * USAGE:
 *   node scripts/bootstrap-super-admin.mjs --email="admin@aurtwiz.com" --password="<STRONG_PASSWORD>" --name="Aurtwiz Admin"
 *
 * SECURITY GUARANTEES:
 * - Runs exclusively in a server-side CLI environment.
 * - Loads credentials securely from .env.local without exposing them to browser.
 * - Creates user directly in auth.users with pre-confirmed email.
 * - Elevates user role in public.profiles to 'super_admin'.
 * - Never prints sensitive credentials to standard output or logs.
 * ==============================================================================
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// 1. Load environment variables from .env.local if present
const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn("Notice: Could not load .env.local via process.loadEnvFile:", err.message);
  }
}

// 2. Validate essential administrative credentials
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  console.error("ERROR: NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) is missing.");
  process.exit(1);
}

if (!serviceRoleKey) {
  console.error("ERROR: SUPABASE_SERVICE_ROLE_KEY is missing. This script requires elevated administrative privileges.");
  process.exit(1);
}

// 3. Parse CLI arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const params = {
    email: "",
    password: "",
    name: "Super Administrator",
    title: "Chief Executive / Founder",
  };

  for (const arg of args) {
    if (arg.startsWith("--email=")) {
      params.email = arg.split("=")[1].trim();
    } else if (arg.startsWith("--password=")) {
      params.password = arg.split("=")[1];
    } else if (arg.startsWith("--name=")) {
      params.name = arg.split("=")[1].trim();
    } else if (arg.startsWith("--title=")) {
      params.title = arg.split("=")[1].trim();
    }
  }

  return params;
}

const { email, password, name, title } = parseArgs();

if (!email || !password) {
  console.log(`
AURTWIZ BUSINESS OS — Super Admin Provisioning CLI

Required Arguments:
  --email="<admin_email>"       The corporate email address for the administrator
  --password="<secure_pwd>"     Strong password (min 8 characters)

Optional Arguments:
  --name="<full_name>"          Full name (Default: "Super Administrator")
  --title="<job_title>"         Executive title (Default: "Chief Executive / Founder")

Example:
  node scripts/bootstrap-super-admin.mjs --email="admin@aurtwiz.com" --password="YourSecurePassword123!" --name="Aurtwiz Admin"
  `);
  process.exit(1);
}

if (password.length < 8) {
  console.error("ERROR: Password must be at least 8 characters long.");
  process.exit(1);
}

// 4. Initialize Supabase Admin Client
const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function runBootstrap() {
  console.log("==================================================================");
  console.log("AURTWIZ BUSINESS OS — FIRST SUPER ADMIN SETUP");
  console.log("Target Supabase Project:", supabaseUrl);
  console.log("Admin Email:", email);
  console.log("Display Name:", name);
  console.log("Job Title:", title);
  console.log("==================================================================\n");

  let userId = null;

  // Step 1: Check if user already exists in auth.users
  console.log("[1/3] Checking auth.users registry...");
  const { data: usersList, error: listError } = await supabaseAdmin.auth.admin.listUsers();
  
  if (listError) {
    console.error("Failed to list users via admin API:", listError.message);
    process.exit(1);
  }

  const existingUser = usersList.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );

  if (existingUser) {
    console.log(` -> Found existing Auth account (User ID: ${existingUser.id})`);
    userId = existingUser.id;
  } else {
    console.log(" -> Creating new authenticated user with email_confirm: true...");
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        job_title: title,
      },
    });

    if (createError) {
      console.error("ERROR: Failed to create user in auth.users:", createError.message);
      process.exit(1);
    }

    userId = created.user.id;
    console.log(` -> Account successfully created in auth.users (ID: ${userId})`);
  }

  // Step 2: Ensure public.profiles record exists and is elevated to super_admin
  console.log("\n[2/3] Verifying and updating public.profiles entry...");
  
  // Wait 1 second to allow PostgreSQL handle_new_user trigger to execute if newly created
  await new Promise((r) => setTimeout(r, 1000));

  const { data: profileRecord, error: profileFetchError } = await supabaseAdmin
    .from("profiles")
    .select("id, email, full_name, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (profileFetchError) {
    console.error("Failed to fetch public.profiles:", profileFetchError.message);
    process.exit(1);
  }

  if (!profileRecord) {
    console.log(" -> Profile was not automatically inserted by trigger. Inserting manually...");
    const { error: insertError } = await supabaseAdmin.from("profiles").insert({
      id: userId,
      email,
      full_name: name,
      job_title: title,
      role: "super_admin",
      is_active: true,
    });

    if (insertError) {
      console.error("ERROR: Failed to insert super admin profile:", insertError.message);
      printManualSqlFallback(email);
      process.exit(1);
    }
  } else {
    console.log(` -> Existing profile found: Current Role = '${profileRecord.role}', Active = ${profileRecord.is_active}`);

    if (profileRecord.role === "super_admin" && profileRecord.is_active) {
      console.log(" -> Account is ALREADY configured as an active Super Admin.");
    } else {
      console.log(" -> Elevating role to 'super_admin' and activating profile...");
      const { error: updateError } = await supabaseAdmin
        .from("profiles")
        .update({
          role: "super_admin",
          full_name: name,
          job_title: title,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId);

      if (updateError) {
        console.warn("\nNOTICE: Direct PostgREST update was intercepted by the database security trigger:");
        console.warn(`Reason: ${updateError.message}`);
        console.log("\nThis is expected behavior when protect_profile_privileged_fields() requires elevated session context.");
        printManualSqlFallback(email);
        process.exit(1);
      }
    }
  }

  // Step 3: Verification
  console.log("\n[3/3] Performing final validation...");
  const { data: verifiedProfile } = await supabaseAdmin
    .from("profiles")
    .select("id, email, full_name, role, is_active")
    .eq("id", userId)
    .single();

  if (verifiedProfile && verifiedProfile.role === "super_admin" && verifiedProfile.is_active) {
    console.log("==================================================================");
    console.log("SUCCESS: SUPER ADMIN ACCOUNT FULLY PROVISIONED & VERIFIED!");
    console.log("------------------------------------------------------------------");
    console.log("Email:       ", verifiedProfile.email);
    console.log("Full Name:   ", verifiedProfile.full_name);
    console.log("Role:        ", verifiedProfile.role);
    console.log("Status:      ", verifiedProfile.is_active ? "ACTIVE" : "INACTIVE");
    console.log("User ID:     ", verifiedProfile.id);
    console.log("------------------------------------------------------------------");
    console.log("You can now log in at: http://localhost:3000/login");
    console.log("==================================================================");
  } else {
    console.error("ERROR: Verification failed. Profile does not reflect super_admin role.");
    printManualSqlFallback(email);
    process.exit(1);
  }
}

function printManualSqlFallback(targetEmail) {
  console.log("\n------------------------------------------------------------------");
  console.log("EXECUTE THE FOLLOWING IN SUPABASE SQL EDITOR TO COMPLETE PROMOTION:");
  console.log("------------------------------------------------------------------");
  console.log(`
BEGIN;
-- Temporarily disable privilege check trigger for promotion
ALTER TABLE public.profiles DISABLE TRIGGER trg_protect_profile_privileged_fields;

UPDATE public.profiles
SET
  role = 'super_admin',
  job_title = 'Super Administrator',
  is_active = true,
  updated_at = NOW()
WHERE email = '${targetEmail}';

-- Re-enable privilege check trigger
ALTER TABLE public.profiles ENABLE TRIGGER trg_protect_profile_privileged_fields;
COMMIT;
  `);
  console.log("------------------------------------------------------------------");
}

runBootstrap().catch((err) => {
  console.error("Unhandled bootstrap error:", err);
  process.exit(1);
});
