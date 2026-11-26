# AURTWIZ BUSINESS OS — FIRST SUPER ADMIN SETUP & SECURITY BLUEPRINT

**Organization:** Aurtwiz Technologies  
**Project Reference:** `eedvoflbomoqiheojogk`  
**Supabase Host:** `https://eedvoflbomoqiheojogk.supabase.co`  
**Application URL:** `http://localhost:3000`  
**Target Role:** `super_admin`  
**Security Status:** Production Hardened (21 Tables, 46 RLS Policies, Privilege-Escalation Locked)  

---

## 1. Executive Summary & Database State

The **AURTWIZ BUSINESS OS** database schema and Row Level Security (RLS) policies have been deployed to the live Supabase instance (`eedvoflbomoqiheojogk`).

### Current Database State:
- **Tables Deployed:** 21 / 21 public tables operational (HTTP 200).
- **Core Business Divisions:** 7 seeded (`TECH`, `CRTV`, `MKTG`, `MDIA`, `GAMS`, `MKT`, `FREE`).
- **Role Hierarchy:** 6 seeded roles in `public.roles`.
- **Active RLS Policies:** 46 policies enforcing strict division isolation and owner data filtering.
- **`public.profiles` Count:** **0 records**.
- **`auth.users` Count:** **0 registered accounts**.

Because `public.profiles` is completely empty, the system is in an unprovisioned state. The database includes security triggers that intentionally prevent users from promoting themselves. This document analyzes the database authentication architecture and provides the exact procedure to bootstrap the first **Super Admin** account.

---

## 2. In-Depth Architectural & Security Inspection

### Task 1: Supabase Auth Configuration Inspection

1. **Authentication Engine:**
   - Identity management is governed by PostgreSQL internal schema `auth.users`.
   - Application sessions use Supabase SSR cookies (`@supabase/ssr`) with server token rotation in `src/lib/supabase/middleware.ts` and `src/lib/supabase/server.ts`.
   - Session lifetime is governed by `AUTH_SESSION_EXPIRY_DAYS=7`.
2. **Registration & Public Signup Policy:**
   - **Internal Single-Company Nature:** AURTWIZ BUSINESS OS is an internal enterprise operations platform for Aurtwiz Technologies staff and contractors.
   - **No Public Signup Route:** The frontend application contains no public registration page (`src/app/(auth)/login`, `forgot-password`, `reset-password`, and `auth/callback` are the only auth routes).
   - **Recommended Supabase Auth Setting:** In the Supabase Dashboard under **Authentication > Providers > Email**, public user registration should be set to **restricted/invite-only** (or "Allow new users to sign up" unchecked) to prevent external unauthorized registration attempts.
3. **Email Confirmation:**
   - In production, email confirmation verifies employee domain identity (`@aurtwiz.com`).
   - For initial bootstrap, the Super Admin account must be created with `email_confirm: true` (or "Auto Confirm User?" checked in the Dashboard) to prevent lockouts prior to production SMTP configuration.

---

### Task 2: Inspection of `handle_new_user()` Trigger

The schema defines an automated trigger that fires whenever a row is inserted into `auth.users`:

```sql
-- Trigger Definition in docs/supabase-schema.sql (lines 641-674)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    job_title,
    role,
    is_active
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'job_title', 'Staff Member'),
    'team_member', -- Default non-privileged role
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

#### Security Properties:
- **`SECURITY DEFINER` with Hardened Search Path:** Runs with PostgreSQL owner privileges to write into `public.profiles` while locking `search_path = public, pg_temp` to defeat schema-hijacking attacks.
- **Strict Role Sanitization:** Even if an attacker attempts to inject `role: "super_admin"` via `raw_user_meta_data` during signup, `handle_new_user()` **completely ignores the role property** and hardcodes `'team_member'`.
- **Idempotency:** `ON CONFLICT (id) DO NOTHING` guarantees that duplicate triggers or webhook retries will not fail or corrupt existing data.

---

### Task 3: Profile Creation Workflow

```mermaid
flowchart TD
    A["Auth User Creation\n(Dashboard / Admin API)"] -->|INSERT| B["auth.users"]
    B -->|AFTER INSERT Trigger| C["public.handle_new_user()"]
    C -->|Extracts metadata\nHardcodes role='team_member'| D["INSERT INTO public.profiles"]
    D -->|Row Created| E["public.profiles\n(role: team_member, is_active: true)"]
    E -->|Requires Elevated Elevation| F["Super Admin Bootstrap Transaction"]
    F -->|role = 'super_admin'| G["Full System Super Admin"]
```

1. An account is registered or created in `auth.users`.
2. The trigger `on_auth_user_created` fires synchronously.
3. A corresponding row is inserted into `public.profiles` with the same UUID `id`.
4. The user is now an active authenticated user, but holds the unprivileged default role of `team_member`.

---

### Task 4: Default Role Assigned to New Users

- **Default Role:** `team_member` (defined both in `public.profiles.role DEFAULT 'team_member'` and in `handle_new_user()`).
- **Permissions Assigned in `public.roles`:**
  ```json
  ["tasks:assigned", "projects:assigned", "profile:own"]
  ```
- **Permission Boundary:**
  - Cannot access financial records, invoices, payments, or expense reports.
  - Cannot modify service definitions or view cross-division CRM leads.
  - Cannot view or edit other staff profiles.
  - Cannot change roles or deactivate accounts.

---

### Task 5: Schema Reference Verification (`public.profiles.role` vs `public.roles`)

1. **Column Data Types:**
   - In `public.profiles`:
     ```sql
     role system_role NOT NULL DEFAULT 'team_member'
     ```
   - In `public.roles`:
     ```sql
     id VARCHAR(50) PRIMARY KEY
     ```
   - Enum Definition:
     ```sql
     CREATE TYPE system_role AS ENUM (
       'super_admin',
       'division_head',
       'project_manager',
       'finance_manager',
       'sales_executive',
       'team_member'
     );
     ```
2. **Relationship Analysis:**
   - There is **no explicit foreign key constraint** between `public.profiles.role` and `public.roles.id`. This is deliberate: PostgreSQL does not permit an enum-typed column to establish a direct foreign key to a `VARCHAR` primary key without explicit type casting.
   - **Type Safety Guarantee:** Data integrity is strictly enforced by PostgreSQL's enum type `system_role`. Any attempt to insert or update an invalid role value (e.g. `'admin'`, `'root'`, or `'guest'`) is rejected immediately at the database engine level with `invalid input value for enum system_role`.
   - `public.roles` acts as the reference metadata catalog containing human-readable display names, descriptions, and permission string arrays used by the application UI.

---

### Task 6: Existing Super Admin Authorization Policies & The Bootstrap Deadlock

#### Security Functions and Triggers:
1. **Helper Function `public.is_super_admin()`:**
   ```sql
   CREATE OR REPLACE FUNCTION public.is_super_admin()
   RETURNS BOOLEAN
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path = public, pg_temp
   AS $$
   BEGIN
     RETURN EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = auth.uid()
         AND role = 'super_admin'
         AND is_active = true
     );
   END;
   $$;
   ```
2. **Privilege-Escalation Guard `protect_profile_privileged_fields()`:**
   ```sql
   CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
   RETURNS TRIGGER
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path = public, pg_temp
   AS $$
   BEGIN
     -- If role or is_active is modified, caller must be a super_admin
     IF (NEW.role IS DISTINCT FROM OLD.role) OR (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
       IF NOT public.is_super_admin() THEN
         RAISE EXCEPTION 'SECURITY VIOLATION: Only Super Admins can alter role or active account status.';
       END IF;
     END IF;
     RETURN NEW;
   END;
   $$;

   CREATE TRIGGER trg_protect_profile_privileged_fields
     BEFORE UPDATE ON public.profiles
     FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_fields();
   ```
3. **Super Admin Authorization Scope:**
   `public.is_super_admin()` grants universal cross-division authority over all 21 tables:
   - `public.divisions` and `public.roles` management.
   - `public.profiles`, `public.user_divisions`, `public.team_members` full control.
   - Universal read/write on `projects`, `tasks`, `clients`, `leads`, `deals`, `invoices`, `payments`, `expenses`, `products`, `orders`, `campaigns`, `media_projects`, `esports_events`, and `activity_logs`.

#### The Bootstrap "Deadlock":
Because `public.profiles` has **0 records**:
1. No user exists with `role = 'super_admin'`.
2. When any new user account is created, `handle_new_user()` assigns `role = 'team_member'`.
3. If that user logs into the app and attempts to update their own role via `UPDATE public.profiles SET role = 'super_admin'`, the trigger `trg_protect_profile_privileged_fields` executes.
4. Because the caller is not already a `super_admin`, `is_super_admin()` evaluates to `false`.
5. The update is rejected with:
   `ERROR: SECURITY VIOLATION: Only Super Admins can alter role or active account status.`
6. Furthermore, in the Supabase SQL Editor or a PostgREST call using the service-role key, `auth.uid()` is `NULL`. Therefore, `is_super_admin()` returns `false`, which would also trip the trigger on a naive `UPDATE`!

**Conclusion:** The first Super Admin cannot be elevated via normal authenticated API requests. Elevation requires an administrative process that manages the trigger during bootstrap.

---

### Task 7: Initial Administrator Provisioning Procedure Check

- **Codebase Audit:** Scanned `src/lib/actions/auth.ts`, `src/lib/actions/team.ts`, and `supabase/migrations/`.
- **Finding:** No bootstrap scripts or initial admin accounts were previously provisioned.
- **Current Database Status:**
  - `auth.users`: 0 users.
  - `public.profiles`: 0 profiles.

---

## 3. Recommended Super Admin Bootstrap Procedures

To ensure security, two procedures are provided. **Procedure A (Supabase SQL Editor)** is the recommended path because it executes directly within the trusted Supabase database control plane.

---

### Procedure A: Supabase Dashboard + SQL Editor (Recommended)

#### Step 1: Create the User in Supabase Auth
1. Log in to your [Supabase Dashboard](https://supabase.com/dashboard/project/eedvoflbomoqiheojogk).
2. In the left navigation, select **Authentication** > **Users**.
3. Click the green **"Add user"** button, then select **"Create user"**.
4. Fill in the user details:
   - **User Email:** Enter your official administrative email (e.g., `admin@aurtwiz.com`).
   - **User Password:** Enter a strong password (minimum 12 characters, including uppercase, lowercase, numbers, and symbols).
   - **Auto Confirm User?:** Toggle this **ON** (ensures immediate access without waiting for external email service setup).
5. Click **"Create user"**.
   - *Result:* Supabase inserts the account into `auth.users`. The database trigger automatically creates a row in `public.profiles` with `role = 'team_member'`.

#### Step 2: Elevate Account to Super Admin
1. In the Supabase Dashboard left navigation, open the **SQL Editor**.
2. Click **"New query"**.
3. Paste the following administrative transaction (replace `admin@aurtwiz.com` with the email you used in Step 1):

```sql
-- ==============================================================================
-- AURTWIZ BUSINESS OS — FIRST SUPER ADMIN ELEVATION TRANSACTION
-- ==============================================================================
BEGIN;

-- 1. Temporarily disable the privilege escalation trigger for this transaction
ALTER TABLE public.profiles DISABLE TRIGGER trg_protect_profile_privileged_fields;

-- 2. Elevate the initial profile to super_admin and set executive metadata
UPDATE public.profiles
SET
  role = 'super_admin',
  full_name = 'Super Administrator',
  job_title = 'Chief Executive / Super Admin',
  is_active = true,
  updated_at = NOW()
WHERE email = 'admin@aurtwiz.com';

-- 3. Re-enable the privilege escalation trigger immediately
ALTER TABLE public.profiles ENABLE TRIGGER trg_protect_profile_privileged_fields;

COMMIT;
```

4. Click **Run** (or `Ctrl + Enter`).
5. Verify output: `Success. No rows returned` (or `UPDATE 1`).

---

### Procedure B: Server-Side Automated CLI Script

For automated environments, a dedicated server-side provisioning script has been prepared at [bootstrap-super-admin.mjs](file:///c:/Users/asus/agencyos-crm/scripts/bootstrap-super-admin.mjs).

#### Operational Security Guarantees:
- **Zero Client Exposure:** Uses `SUPABASE_SERVICE_ROLE_KEY` exclusively on the local server. The key is never compiled into client bundles or sent to the browser.
- **Pre-Confirmed Account:** Calls `supabaseAdmin.auth.admin.createUser({ email_confirm: true })`.
- **Safe Fallback:** If intercepted by the trigger, it outputs the exact SQL query required.

#### CLI Command:
Run the script outside the sandbox:

```powershell
node scripts/bootstrap-super-admin.mjs --email="admin@aurtwiz.com" --password="<YOUR_STRONG_PASSWORD>" --name="Super Administrator"
```

---

## 4. Verification and Validation Protocol

Once Procedure A or B has been executed, perform the following verification steps:

### Verification 1: Database Role Verification (SQL Query)
Execute in Supabase SQL Editor:

```sql
SELECT 
  id,
  email,
  full_name,
  job_title,
  role,
  is_active,
  created_at
FROM public.profiles
WHERE role = 'super_admin';
```

**Expected Result:** Exactly **1 row** returned with `role = 'super_admin'` and `is_active = true`.

---

### Verification 2: Application UI Login & Authorization Test
1. Open the local development application in your browser:
   **`http://localhost:3000/login`**
2. Enter the provisioned Super Admin credentials:
   - **Work Email:** The email used during setup (e.g., `admin@aurtwiz.com`).
   - **Password:** The password configured.
3. Click **"Sign In"**.

#### Expected Behavior:
- The system authenticates via `src/lib/actions/auth.ts`.
- The user is redirected to **`http://localhost:3000/dashboard`**.
- The dashboard top navigation and sidebar display:
  - All **7 Business Divisions** accessible.
  - Complete executive overview across Projects, CRM Deals, Invoices, and Team Roster.
  - Access to **`/team`** where the Super Admin can view all staff and update permissions.
  - Access to **`/settings`** for organizational configurations.

---

## 5. Permanent Database Trigger Enhancement (Best Practice)

To enable future administrative operations via the Service Role Key or SQL Editor without disabling triggers, consider applying this permanent enhancement to `protect_profile_privileged_fields()`:

```sql
-- Hardened trigger that allows postgres superuser and service_role to manage roles
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Trusted administrative execution contexts (SQL Editor or Server Admin API)
  IF current_user = 'postgres' OR auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- Authenticated application users must be active super admins to alter role or status
  IF (NEW.role IS DISTINCT FROM OLD.role) OR (NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'SECURITY VIOLATION: Only Super Admins can alter role or active account status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
```

---

## 6. Security Checklist & Safeguards

- [ ] **Service-Role Key Security:** Ensure `SUPABASE_SERVICE_ROLE_KEY` remains in `.env.local` and is never prefixed with `NEXT_PUBLIC_`.
- [ ] **Public Signups Restricted:** In Supabase Dashboard (**Authentication > Providers > Email**), verify that arbitrary public signups are disabled.
- [ ] **Audit Trail:** Any subsequent role changes performed via the UI are recorded in `public.activity_logs` via `logActivity()`.
- [ ] **MFA / 2FA Recommendation:** Once logged in, configure Multi-Factor Authentication in Supabase for the Super Admin account.
