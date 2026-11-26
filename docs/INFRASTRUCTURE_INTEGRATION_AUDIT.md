# AURTWIZ BUSINESS OS — INFRASTRUCTURE INTEGRATION AUDIT REPORT

**Organization:** Aurtwiz Technologies  
**Project:** AURTWIZ BUSINESS OS (`agencyos-crm`)  
**Audit Date:** 2026-11-25  
**Audit Scope:** Local Application, GitHub Repository, Supabase Project, Database Migrations, Environment Configuration  
**Audit Mode:** Strictly Read-Only Inspection & Live Non-Destructive Verification  

---

## Executive Scorecard (Category Status)

| Audit Category | Status | Critical Summary |
|---|---|---|
| **1. GitHub Repository & Version Control** | **NEEDS ATTENTION** | Connected to `aurtwiztechnologies/aurtwiztechnologies` on `main` (`511b69d`), `.env.local` excluded via `.gitignore`, migrations tracked. **Critical security finding:** plaintext GitHub PAT stored in `.git/config` under `[branch "main"] remote`. Also 3 untracked local files are not yet pushed, and `.github/workflows/` does not exist. |
| **2. Supabase Project & Live Database** | **NEEDS ATTENTION** | Live project `eedvoflbomoqiheojogk.supabase.co` reachable; 21/21 core tables deployed; `divisions` (7), `roles` (6), `profiles` (1 active `super_admin`) verified; anon RLS blocks reads (`0` rows). **Issues:** `disable_signup: false` permits API signups, `public.follow_ups` is missing (`404`), `public.services` has `0` rows, and CLI migration tracking (`supabase/config.toml`) is absent. |
| **3. Local Application & Auth Architecture** | **NEEDS ATTENTION** | Next.js 16.3.8 builds (`BUILD_ID: f1hC-BnNWSgFeTlczGcdz`), `tsc --noEmit` exits `0`, middleware redirects unauthenticated routes (`307`). **Issues:** `next@16.3.8` has Critical/High CVEs (`npm audit`), `src/lib/supabase/client.ts` uses `@supabase/supabase-js` (`localStorage`) instead of `@supabase/ssr` `createBrowserClient` (cookie sync mismatch), `src/middleware.ts` uses deprecated Next 16 convention & fails open when env vars are missing, hardcoded mock notifications in header popover, and 4 ESLint purity errors remain. |
| **4. Database Migration Synchronization** | **NEEDS ATTENTION** | `supabase/migrations/20261116153000_aurtwiz_core_schema.sql` matches `docs/supabase-schema.sql` (ignoring CRLF/LF) and matches all 21 live tables. **Discrepancy:** Applied manually via SQL Editor rather than Supabase CLI (`supabase_migrations` unlinked), `follow_ups` schema not yet authored/deployed, and `docs/supabase-schema.backup.sql` (406-line draft) sits alongside canonical SQL. |
| **5. Environment Configuration** | **NEEDS ATTENTION** | `.env.local` holds working Supabase URL, publishable anon key, and service-role secret key; `.gitignore` protects `.env*`. **Gaps:** `NEXT_PUBLIC_SITE_URL` referenced in `src/lib/actions/auth.ts` is missing from `.env.example` and `.env.local`; `AUTH_SESSION_COOKIE_NAME` and `AUTH_SESSION_EXPIRY_DAYS` are unused in code. |

### Connection Verification Summary

| Verification Target | Status | Verification Evidence |
|---|---|---|
| **Local App -> Supabase Connection** | **PASS** | Local `next start` route handler `/auth/callback?code=audit_probe` connected live to `eedvoflbomoqiheojogk.supabase.co`, exchanged/rejected invalid PKCE token, and redirected (`307`) to `/login?error=...`. |
| **GitHub Contains Latest Code** | **FAIL / NEEDS ATTENTION** | `origin/main` matches `HEAD` (`511b69d`), but 3 local files (`docs/FIRST_SUPER_ADMIN_SETUP.md`, `docs/PROJECT_PROGRESS_AUDIT.md`, `scripts/bootstrap-super-admin.mjs`) plus this audit report are untracked and not pushed. |
| **Database Migrations Synchronized** | **NEEDS ATTENTION** | 21/21 core tables match canonical migration SQL; CLI migration state not linked (`supabase/config.toml` missing; `Accept-Profile: supabase_migrations` returns `406` on REST API), `public.follow_ups` does not exist (`404`). |
| **Environment Variables Configured** | **NEEDS ATTENTION** | Core Supabase keys work (`sb_publishable_...`, `sb_secret_...`), but `NEXT_PUBLIC_SITE_URL` is missing and `AUTH_SESSION_*` variables are unreferenced. |
| **Auth Works with Configured Supabase** | **NEEDS ATTENTION** | Live GoTrue `v2.198.0` healthy (`200`), dummy password probe returns `400 invalid_credentials`, 1 confirmed Super Admin user (`aur***@gmail.com`) recorded sign-in on `2026-11-18`. **Gap:** Browser client (`localStorage`) is out of sync with SSR cookie sessions. |

---

## 1. GitHub Connection & Version Control Audit (Task 1)

| Check | Outcome | Verified Evidence |
|---|---|---|
| **Connected Repository** | **PASS** | `.git/config` `[remote "origin"]`: `https://github.com/aurtwiztechnologies/aurtwiztechnologies.git` |
| **Current Branch** | **PASS** | `.git/HEAD` -> `ref: refs/heads/main` (`511b69def73d1ddd83048d40ed780acc242d1d4d`) |
| **Local Commits Committed** | **FAIL (Untracked Files)** | Zero modified tracked files, **but 3 untracked local files** exist: `docs/FIRST_SUPER_ADMIN_SETUP.md`, `docs/PROJECT_PROGRESS_AUDIT.md`, `scripts/bootstrap-super-admin.mjs` (plus this audit report). |
| **Remote Synchronization** | **NEEDS ATTENTION** | `git ls-remote origin HEAD refs/heads/main` matches local `HEAD` (`511b69def73d1ddd83048d40ed780acc242d1d4d`). Local `.git/refs/remotes/` is absent (no local `git fetch` executed yet), and untracked local files are not on GitHub. |
| **Recent Commit History** | **PASS** | `511b69d` `docs: add live Supabase database verification report`<br>`b82209c` `feat: complete Aurtwiz Business OS implementation with 21 tables, auth, RBAC, and all 12 modules` |
| **`.gitignore` Verification** | **PASS** | Line 34 excludes `.env*` while whitelisting `!.env.example`. Also excludes `/node_modules`, `/.next/`, `.vercel`, `*.pem`. |
| **Sensitive Env Exclusion** | **PASS** | `git check-ignore -v .env.local` confirms ignored (`.gitignore:34:.env*`). `git ls-files .env*` confirms only `.env.example` is tracked. |
| **Migrations Version-Controlled** | **PASS** | `git ls-files` confirms tracked: `supabase/migrations/20261116153000_aurtwiz_core_schema.sql`, `supabase/migrations/rollback/20261116153000_rollback_aurtwiz_core_schema.sql`, `docs/supabase-schema.sql`, `docs/supabase-schema.backup.sql`, `docs/supabase-rollback.sql`. |
| **GitHub CI/CD Workflows** | **FAIL (Missing)** | `.github/` directory does not exist. No automated build, lint, test, or database migration workflows exist. |
| **Git Credential Hygiene** | **FAIL (Critical Security)** | `.git/config` lines 14–16 contain `[branch "main"] remote = https://<REDACTED_TOKEN>@github.com/aurtwiztechnologies/aurtwiztechnologies.git` exposing a plaintext GitHub Personal Access Token on disk. |

---

## 2. Supabase Project & Live Database Audit (Task 2)

### 2.1 Configured Project & Connection Architecture
- **Project Reference:** `eedvoflbomoqiheojogk`
- **Project Host:** `https://eedvoflbomoqiheojogk.supabase.co`
- **API Key Formats Verified:**
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: `sb_publishable_...` (Supabase new publishable key format)
  - `SUPABASE_SERVICE_ROLE_KEY`: `sb_secret_...` (Supabase new secret key format; present only in server `.env.local`, not `NEXT_PUBLIC_`)
- **Database Access Mode:** HTTPS PostgREST (`@supabase/ssr` and `@supabase/supabase-js`). Neither `DATABASE_URL` nor `supabase/config.toml` is configured locally for direct PostgreSQL or Supabase CLI migrations.

### 2.2 Live Schema, Seed Data & `follow_ups` Verification
Live read-only introspection against `GET /rest/v1/` (OpenAPI spec) and `HEAD /rest/v1/<table>?select=*` (`Prefer: count=exact`) returned:

- **OpenAPI Spec Status:** `200 OK`
- **Remote Table Count:** **21 / 21 expected tables** (`missingFromRemote: []`, `extraInRemote: []`)
- **`public.follow_ups` Check:** **MISSING (`404 Not Found`)** — `openApiSpec.hasFollowUps` is `false`.

| Table | Live HTTP Status | Live Row Count | Migration / Seed Parity Notes |
|---|---|---|---|
| `divisions` | `200 OK` | **7** | Matches 7 seeded divisions (`TECH`, `CRTV`, `MKTG`, `MDIA`, `GAMS`, `MKT`, `FREE`). |
| `roles` | `200 OK` | **6** | Matches 6 seeded RBAC roles. |
| `profiles` | `200 OK` | **1** | Active `super_admin` (`aur***@gmail.com`, `is_active: true`, `hasPrimaryDivision: false`). |
| `services` | `200 OK` | **0** | **Discrepancy:** UI catalog displays 31 services from hardcoded `src/config/divisions.ts`, while DB table has 0 seeded rows. |
| Other 17 core tables (`user_divisions`, `team_members`, `clients`, `leads`, `deals`, `projects`, `tasks`, `invoices`, `payments`, `expenses`, `products`, `orders`, `campaigns`, `media_projects`, `esports_events`, `activity_logs`, `notifications`) | `200 OK` | **0** each | Schema deployed; operational data not yet populated. |
| `follow_ups` | **`404 Not Found`** | N/A | **Missing table** blocking Step 8 (Follow-up Management). |

### 2.3 Migration Comparison & Discrepancies
- `docs/supabase-schema.sql` (931 lines) vs `supabase/migrations/20261116153000_aurtwiz_core_schema.sql` (931 lines): **Identical text content** (`40,841` characters each after `CRLF`/`LF` normalization; line-ending difference only).
- `docs/supabase-schema.backup.sql` (406 lines): Older Step 1 draft schema retained in `docs/`.
- **Remote Migration History:** Probing `/rest/v1/schema_migrations` with `Accept-Profile: supabase_migrations` returned `406 PGRST106` (`Only the following schemas are exposed: public, graphql_public`). Because schema DDL was executed manually via Supabase SQL Editor and `supabase/config.toml` does not exist locally, Supabase CLI migration tracking is not linked.

### 2.4 RLS & Security Verification (Live)
- Anonymous key (`sb_publishable_...`) `GET` requests across 13 core tables (`divisions`, `roles`, `profiles`, `leads`, `clients`, `deals`, `projects`, `tasks`, `invoices`, `payments`, `expenses`, `activity_logs`, `notifications`) all returned `200 OK` with **`0` rows (`blocked: true`)**.
- **Important nuance:** Direct `pg_policies` catalog inspection is not exposed via PostgREST HTTPS API (would require Postgres connection / Supabase CLI / SQL Editor). Live tests confirm anonymous reads are blocked, while authenticated RLS policies rely on the SQL executed from `docs/supabase-schema.sql`.
- **Note on Authenticated Read Policies in Schema:** Several policies in `docs/supabase-schema.sql` use `FOR SELECT TO authenticated USING (true)` (`divisions`, `roles`, `profiles`, `user_divisions`, `team_members`, `services`, `clients`, `products`, `esports_events`, `activity_logs`), and `leads` allows `INSERT TO authenticated WITH CHECK (true)`. This is safe **only if** external public registration is disabled.

### 2.5 Live Authentication Configuration (`GET /auth/v1/settings` & `/auth/v1/admin/users`)
- **GoTrue Health:** `200 OK` (`GoTrue v2.198.0`)
- **Providers Active:** `email: true` (all OAuth providers, phone, SAML, and anonymous sign-ins are `false`)
- **CRITICAL SECURITY FINDING — `disable_signup: false`:** Live GoTrue settings report `disable_signup: false` and `mailer_autoconfirm: false`. Because the project's `NEXT_PUBLIC_SUPABASE_ANON_KEY` is public in client bundles, any external party can call `POST /auth/v1/signup` directly against Supabase Auth, wait for/confirm email, trigger `handle_new_user()` to become an active `team_member`, and gain `authenticated` read access to internal tables (`profiles`, `clients`, `activity_logs`, etc.).
- **Auth Users:** `totalUsers: 1` (`aur***@gmail.com`), `emailConfirmed: true`, `lastSignInAt: 2026-11-18T16:20:03.183584Z`.

---

## 3. Application & Environment Audit (Task 3)

### 3.1 Dependencies & Build (`package.json`, `next.config.ts`)
- **Framework:** `next@16.3.8`, `react@19.2.8`, `@supabase/ssr@0.5.2`, `@supabase/supabase-js@2.49.1`.
- **Dependency Vulnerabilities (`npm audit --json`):** **8 vulnerabilities (`1 critical`, `7 moderate`)** out of 454 packages:
  - **`next` (`16.0.0 - 16.4.4`):** Includes Critical unauthenticated RCE advisories (`GHSA-2464-fhr4-w9xw` Image Optimization SVG RCE, `GHSA-673q-mjm6-r5xr` `use cache` RCE), High App Router Server Actions DoS (`GHSA-p3m5-59mp-jv5r`), plus 6 Moderate advisories.
  - **`minimatch` (`7.0.0 - 11.0.0` via `@typescript-eslint/*`):** Moderate ReDoS (`GHSA-g3hv-75wg-m249`).
- **TypeScript (`npx tsc --noEmit`):** **PASS** (Exit code `0`, 0 compilation errors).
- **ESLint (`npm run lint`, noted in prior audit / unchanged codebase):** Contains **4 React 19 purity errors** (`Math.random()` / `Date.now()` in `useState` initializers inside `invoices-client.tsx` and `projects-client.tsx`) and 44 unused variable warnings.
- **`next.config.ts`:** Empty default object (`{}`). No HTTP security headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`) configured.

### 3.2 Supabase Client, Auth Provider & Middleware
1. **Browser vs. SSR Cookie Session Mismatch (`src/lib/supabase/client.ts`):**
   - `src/lib/supabase/server.ts` and `src/lib/supabase/middleware.ts` use `createServerClient()` from `@supabase/ssr`, which persists session tokens in **HTTP cookies**.
   - `src/lib/supabase/client.ts` imports `createClient()` from `@supabase/supabase-js` instead of `createBrowserClient()` from `@supabase/ssr`. Verified in `node_modules/@supabase/auth-js/dist/main/GoTrueClient.js` (line 254–255) that plain `createClient()` defaults to **`globalThis.localStorage`**, NOT `@supabase/ssr` cookies!
   - **Impact:** Browser-side `AuthProvider` (`src/components/providers/auth-provider.tsx`) calls `supabase.auth.getSession()` in `localStorage`, failing to read the SSR cookie session created by `signIn` Server Action (`src/lib/actions/auth.ts`). Consequently, `UserMenu` and `RoleGuard` may display fallback `"team_member"` / `"Staff Member"` even when authenticated on the server as `super_admin`.
2. **Client Singleton & Build Guard Risk:** `src/lib/supabase/client.ts` calls `createSupabaseClient(supabaseUrl, supabaseAnonKey)` at module import time (using `""` fallback) AND exports `createClient()`, risking build crashes if env vars are omitted and multiple GoTrue instances.
3. **Middleware Convention & Fail-Open Risk (`src/middleware.ts`, `src/lib/supabase/middleware.ts`):**
   - Verified in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md`: Next.js 16 deprecates `middleware.ts` in favor of `proxy.ts`.
   - Verified live on `next start -p 3099`: `/` redirects `307 -> /dashboard`, `/login` returns `200`, and `/dashboard`, `/leads`, `/finance/invoices` redirect `307 -> /login?redirectedFrom=...`.
   - **Fail-Open Risk:** Lines 27–29 of `src/lib/supabase/middleware.ts` bypass auth completely (`return response;`) if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is empty in a misconfigured deployment.
4. **Server Actions & Unused Admin Client:**
   - All 12 modules in `src/lib/actions/` use `createServerSupabaseClient()`. `read` queries swallow errors and return `[]`, hiding database connectivity issues.
   - `src/lib/supabase/admin.ts` (`createAdminClient()`) has proper client guards (`typeof window !== "undefined"`), though it is currently unused anywhere in `src/`.
5. **Hardcoded UI Mock Data Leftovers:**
   - `src/components/layout/notifications-popover.tsx`: Uses static `INITIAL_NOTIFICATIONS` instead of `getNotifications()`; `src/config/navigation.ts` hardcodes `badge: "3"`.
   - `src/app/(shell)/services/services-client.tsx`: Accepts `dbServices` from Supabase but ignores it and renders hardcoded `DIVISIONS`.
   - `src/components/layout/division-switcher.tsx`: Renders inside `TopHeader` with no global filtering callback wired.
   - `src/config/brand.ts`: Contains placeholder `adminUser` object (`Alex Vance`).

### 3.3 Environment Configuration Audit (`.env.example` vs `.env.local` vs `src/`)
| Variable | `.env.example` | `.env.local` | Usage in `src/` | Status |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Present | Configured (`eedvoflbomoqiheojogk.supabase.co`) | Used in `client.ts`, `server.ts`, `middleware.ts`, `admin.ts` | **PASS** |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Present | Configured (`sb_publishable_...`) | Used in `client.ts`, `server.ts`, `middleware.ts` | **PASS** |
| `SUPABASE_SERVICE_ROLE_KEY` | Present | Configured (`sb_secret_...`) | Used in `admin.ts`, `scripts/bootstrap-super-admin.mjs` | **PASS** |
| `SUPABASE_URL` | Absent | Absent | Checked first in `admin.ts:19` before `NEXT_PUBLIC_SUPABASE_URL` | **OK (Fallback)** |
| `NEXT_PUBLIC_SITE_URL` | **Absent** | **Absent** | `src/lib/actions/auth.ts:92` (password reset redirect) | **NEEDS ATTENTION** |
| `NEXT_PUBLIC_COMPANY_NAME` / `PLATFORM_NAME` / `APP_ENV` | Present | Configured | Configured (note `BRAND_CONFIG` hardcodes text rather than reading env) | **PASS / LOW** |
| `AUTH_SESSION_COOKIE_NAME` / `AUTH_SESSION_EXPIRY_DAYS` | Present | Configured | **Unused anywhere in `src/`** | **NEEDS ATTENTION** |

---

## 4. Consolidated Findings: Missing Configs, Security Issues & Discrepancies

### 4.1 Security Issues (Ordered by Severity)
1. **CRITICAL — Plaintext GitHub PAT in `.git/config`:** `[branch "main"] remote` still contains the full GitHub PAT URL on disk.
2. **CRITICAL — Next.js `16.3.8` Vulnerabilities:** Critical RCE & High Server Actions DoS advisories reported by `npm audit`.
3. **HIGH — Public Auth Signups Enabled (`disable_signup: false`):** Live GoTrue allows external API signups that receive active `team_member` status and `authenticated` table read access.
4. **MEDIUM — Middleware Fail-Open When Env Missing:** `src/lib/supabase/middleware.ts` silently permits unauthenticated traffic if Supabase env vars are undefined.
5. **MEDIUM — Missing HTTP Security Headers:** No `CSP`, `X-Frame-Options`, `X-Content-Type-Options`, or `Referrer-Policy` headers in `next.config.ts`.
6. **LOW — Placeholders in Server Client:** `src/lib/supabase/server.ts` falls back to `"https://placeholder.supabase.co"` instead of failing fast.

### 4.2 Functional / Integration Bugs & Migration Discrepancies
1. **Browser vs. SSR Auth Storage Split:** `src/lib/supabase/client.ts` uses `localStorage` (`@supabase/supabase-js`) instead of cookie storage (`@supabase/ssr` `createBrowserClient`), breaking client-side `AuthProvider` synchronization with SSR login cookies.
2. **Missing `public.follow_ups` Table:** Confirmed `404` on live Supabase; missing from `docs/supabase-schema.sql` and `supabase/migrations/`.
3. **Unseeded `public.services` Table:** `0` rows in live DB while UI statically renders 31 services.
4. **Untracked Local Files & Missing `.github/` CI:** 3 local files (`docs/FIRST_SUPER_ADMIN_SETUP.md`, `docs/PROJECT_PROGRESS_AUDIT.md`, `scripts/bootstrap-super-admin.mjs`) are uncommitted; `.github/workflows/` absent.
5. **Dev Server Down Post-Restart & No Cloud Host:** Port 3000 dev server stopped on restart; no Vercel/production deployment URL exists yet.

---

## 5. Recommended Corrections (Prioritized Action Plan)

1. **Immediate Security Hygiene (Pre-Code):**
   - Revoke/rotate the exposed GitHub PAT on GitHub immediately and remove the tokenized `remote = https://...` line from `.git/config` `[branch "main"]` (replace with `remote = origin`).
   - In Supabase Dashboard (**Authentication > Providers > Email**), disable **"Allow new users to sign up"** (`disable_signup: true`) so only invited/admin-created staff can enter `auth.users`.
2. **Critical Application & Dependency Fixes:**
   - Upgrade `next` and `eslint-config-next` beyond `16.4.4` (and update `minimatch` via audit fix) to remediate all Critical/High advisories.
   - Update `src/lib/supabase/client.ts` to use `createBrowserClient` from `@supabase/ssr` so browser `AuthProvider`, `UserMenu`, and `RoleGuard` share the exact SSR cookies used by `server.ts` and `middleware.ts`.
   - Fix `src/lib/supabase/middleware.ts` to fail closed (redirect to `/login` or return `503`) if env vars are missing, and migrate `src/middleware.ts` -> `src/proxy.ts` per Next.js 16 convention.
   - Fix the 4 ESLint purity errors in `invoices-client.tsx` and `projects-client.tsx`.
3. **Environment & Live Wiring Cleanup:**
   - Add `NEXT_PUBLIC_SITE_URL` to `.env.example` and `.env.local` (and production hosting env). Remove or implement `AUTH_SESSION_COOKIE_NAME` / `AUTH_SESSION_EXPIRY_DAYS`.
   - Wire `NotificationsPopover` to live `getNotifications()` and `ServicesClient` to `dbServices` (plus seed the 31 services into `public.services`).
4. **Migration & Repository Synchronization:**
   - Link Supabase CLI (`supabase link --project-ref eedvoflbomoqiheojogk`) or document SQL Editor manual tracking cleanly, then author and deploy `follow_ups` migration for Step 8.
   - Add `.github/workflows/ci.yml` (`tsc`, `lint`, `build`) and commit/push documentation & scripts cleanly to `origin/main`.

---

## 6. Exact Next Development Step

**Next Step:** Perform **Security & Auth Integration Remediation** before building new features:
1. Rotate the GitHub PAT and clean `[branch "main"] remote` in `.git/config` to `origin`.
2. Disable public signups (`disable_signup = true`) in the Supabase Dashboard Auth settings.
3. Fix `src/lib/supabase/client.ts` to use `createBrowserClient` from `@supabase/ssr`, upgrade `next` past `16.4.4`, and resolve the 4 ESLint purity errors so `npm run lint`, `npx tsc --noEmit`, `npm audit`, and `npm run build` all pass cleanly.
