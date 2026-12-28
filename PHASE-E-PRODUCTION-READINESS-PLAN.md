# SK KeyCode â€” Phase E-0 Production Readiness Preflight Audit & Plan

**Generated:** 2026-12-29T00:25+05:30
**Scope:** Audit & Planning Only (GoDaddy Airo Node.js Hosting + Hosted MySQL + GitHub Integration for `skclasses.in`)
**Git Branch / Base Commit:** `feat/mysql-migration` (`7e18e91`, tag `checkpoint/phase-a-b-verified`; `main` untouched at `8dd9b0b`)
**Verified Baseline Input:** [`PHASE-D-COMPLETE-REPORT.md`](./PHASE-D-COMPLETE-REPORT.md)
**Strict Guardrails Observed:** Zero application/config files modified, zero passwords rotated, zero DB/backup records altered, zero commits/pushes/deployments executed.

---

## 1. Executive Summary & Readiness Verdict

Following Phase D verification on local MySQL `sk_keycode_dev`, the core unified Next.js + 8-microservice MySQL application is functionally ready for staging on GoDaddy Airo, **subject to 6 mandatory pre-deployment / cutover actions**:

1. **Admin Credential Rotation:** Active `AdminSK4679` MySQL password hash still matches `ADMIN_INITIAL_PASSWORD` in `.env` (`dbHashMatchesEnvInitialPassword: true`).
2. **Airo Hosted MySQL Provisioning & Clean Baseline Import:** Provision `sk_keycode_prod` cleanly via `migrate.js` + clean EJSON baseline **before** first boot of `server.js` (to avoid `seedDefaultAccountsIfEmpty()` creating demo student accounts and to prevent local test/activity data from entering production).
3. **Git Exclusion Hardening:** Strengthen `.gitignore` (`backups/`, `*.dump`, `*.ejson`, `*.sha256`, `mysql-*.sql` excluding `backend/shared/migrations/*.sql`) before staging/committing `feat/mysql-migration`.
4. **Brevo IP Whitelisting & Google OAuth Callbacks:** Authorize Airo's outbound IP in Brevo Security (critical because `devOtp` is disabled when `NODE_ENV=production`) and register live Airo preview + `skclasses.in` OAuth callback URLs in Google Cloud Console.
5. **Non-Interactive ESLint Configuration & C++ Fallback Polish:** Add `eslint`, `eslint-config-next`, and `frontend/.eslintrc.json`, and improve `editor-service` C++ `JSCPP` `std::` diagnostics/handling.
6. **Live GoDaddy Airo Preview Smoke Verification:** Verify MySQL TLS (`MYSQL_SSL`), SSE non-buffering, Next.js Google Fonts network build (`fonts.googleapis.com`), cookies over HTTPS proxy, OAuth login, and email delivery on the actual Airo preview URL before cutting DNS.

---

## 2. Admin Security Remediation Plan

### 2.1 Audit Findings (`auth-service/src/index.js`, `authMiddleware.js`, `verify-mysql-import.js`)
- **Confirmed Warning:** During Phase B import, canonical production administrator `AdminSK4679` (`id: 6b313fb74e064a12de8d473a`) kept the dev password hash (`password_changed_at: 2026-12-16T16:32:13.998Z`), which matches `ADMIN_INITIAL_PASSWORD` in `.env`. Retaining an active plaintext copy of the live admin password in environment configuration creates credential-exposure risk if `.env` or hosting dashboard variables are viewed or backed up.
- **Strengths Already Active in Code:**
  - `ensureDedicatedAdminAccount()` (`backend/auth-service/src/index.js:285-335`) only hashes `ADMIN_INITIAL_PASSWORD` when creating a new admin or upgrading an unrotated legacy admin (`isLegacyAdmin && !adminDoc.passwordChangedAt`). Once an admin row has `adminUserId` and `passwordChangedAt`, restarts **never** overwrite the database hash even if `ADMIN_INITIAL_PASSWORD` is removed.
  - Passwords use `bcryptjs` cost factor `12`; `validateStrongAdminPassword` requires `8â€“128` characters with uppercase, lowercase, and numeric characters.
  - `POST /api/auth/admin/change-password` and `POST /api/auth/admin/reset-password` update `passwordHash` + `passwordChangedAt`, call `revokeActiveSessionsForUser()` inside a MySQL transaction, and clear `sk_session`.
  - Every API request checks live `sessions.revoked_at` and `expires_at` via `verifyRequestSession()` (`backend/shared/authMiddleware.js`).
- **Additional Risk Checks:**
  - If `NODE_ENV` is accidentally omitted in production, `authMiddleware.js:18` falls back to a static dev JWT secret. In production, `NODE_ENV=production` **must** be set so `getSessionSecret()` fails fast if `SESSION_SECRET`/`JWT_SECRET` are missing.
  - `POST /api/auth/admin/forgot-password` relies on Brevo HTTP API (`401` if outbound IP is not allowlisted).
  - `loginRateLimiter` (`10` attempts / `15m` per target, `60` / IP) and `forgotPwRateLimiter` (`5` / `15m` per target) use an in-memory `Map` (sufficient for single-process Airo; resets on process restart).

### 2.2 Exact Safe Rotation Plan (Do Not Execute Until Approved Cutover)
1. **Prerequisite:** Ensure target MySQL database (local dev or production Airo MySQL) is running and accessible, and that an active session/login works with the current admin password.
2. **Rotate via Authenticated Endpoint:**
   - Sign in as `AdminSK4679` at `/admin` -> Settings -> Change Admin Password (calls `POST /api/auth/admin/change-password` with `{ currentPassword, newPassword, confirmPassword }`, where `newPassword` uses a unique high-entropy passphrase meeting `>= 8` chars, upper, lower, numeric).
   - Confirm response returns `{ updated: true, sessionsRevoked: true }`, existing `sessions` rows for `6b313fb74e064a12de8d473a` receive `revoked_at`, previously issued JWTs immediately fail with HTTP `401`, and `sk_session` cookie clears cleanly.
3. **Verify Re-login & Remove Bootstrap Secret:**
   - Log in with the newly rotated admin password (`POST /svc/auth/api/auth/login` -> `200`).
   - **Remove `ADMIN_INITIAL_PASSWORD`** from GoDaddy Airo production environment variables (and from local `.env` once local dev is rotated). Because `AdminSK4679` already exists with `password_changed_at` populated, `ensureDedicatedAdminAccount()` does not require `ADMIN_INITIAL_PASSWORD` at startup (`crypto.randomBytes(24)` is only used when no admin row exists at all).
4. **Verify Warning Cleared:**
   - Re-run non-mutating check ensuring `dbHashMatchesEnvInitialPassword` is `false` (or `envInitialPasswordConfigured: false`) with **0** passwords or hashes logged.

---

## 3. Production MySQL Readiness Plan (GoDaddy Airo Hosted MySQL)

### 3.1 Migration Runner & Pool Compatibility Audit
- **`backend/shared/migrations/001_initial_schema.sql` & `migrate.js`:**
  - Defines `31` InnoDB `utf8mb4_unicode_ci` application tables (`36` foreign keys) plus `_schema_migrations` (`32` total).
  - `migrate.js` splits DDL cleanly (`multipleStatements: false`), handles pre-provisioned hosted databases where `CREATE DATABASE` is disallowed (`ER_DBACCESS_DENIED_ERROR` / `ER_SPECIFIC_ACCESS_DENIED_ERROR`), records SHA-256 checksums, and fails loudly if an applied migration file is edited instead of adding `002_*.sql`.
  - Caveat: MySQL DDL implicitly commits per statement (`runMigrate` does not wrap DDL in a single rollback transaction); because every `CREATE TABLE` uses `IF NOT EXISTS`, re-running after a partial failure is idempotent.
- **`backend/shared/mysqlPool.js`:**
  - Enforces UTC session timezone (`SET time_zone = '+00:00'`) so `NOW()`, `CURRENT_TIMESTAMP(3)`, and JS `Date` serialization (`timezone: 'Z'`) stay synchronized across Windows IST and UTC servers.
  - Supports environment-specific production overrides (`MYSQL_HOST_PROD`, `MYSQL_PORT_PROD`, `MYSQL_DATABASE_PROD`, `MYSQL_USER_PROD`, `MYSQL_PASSWORD_PROD`, or `MYSQL_URL_PROD`), connection pooling (`MYSQL_CONNECTION_LIMIT=15` default in production), and TLS/SSL (`MYSQL_SSL`, `MYSQL_SSL_REJECT_UNAUTHORIZED`, `MYSQL_SSL_CA_PATH`).

### 3.2 Provisioning Clean Production MySQL Without Local Test/Activity Data
**Critical Rule:** **NEVER** restore a dump of local `sk_keycode_dev` into production. `sk_keycode_dev` contains Phase D / interactive sessions (`5`), code snippets (`1`), recent dev chat sessions (`2` new), and dev notifications/activities (`4`).

Also **Critical Boot Ordering Hazard (`seedDefaultAccountsIfEmpty()`):**
In `backend/auth-service/src/index.js:337-405`, if `server.js` starts against an empty MySQL database where `COUNT(*) FROM users WHERE role = 'STUDENT'` equals `0`, `initAuth()` automatically seeds demo students `aarav@skclasses.com` (`SKS-0001-2026`) and `riya@skclasses.com` (`SKS-0002-2026`) with password `Student@123`. Therefore, schema migration and production account/curriculum population **must run before the first boot of `server.js`**.

**Approved Provisioning Sequence:**
1. **Provision Empty Production Database on Airo:**
   - Create/locate the Hosted MySQL database in GoDaddy Airo dashboard; obtain hostname, port, database name, username, password, TLS requirement (`MYSQL_SSL=true` / CA cert if applicable), and whether remote access from workstation is allowed vs Airo-internal only.
2. **Run Schema Migration (`npm run db:migrate`) Against Production Target:**
   - Pre-flight offline validate: `npm run db:migrate:dry-run` -> `31` app tables + `_schema_migrations` (`sha256` verified).
   - Inspect status (`NODE_ENV=production node backend/shared/migrate.js --status`) and apply (`NODE_ENV=production node backend/shared/migrate.js`) either from approved remote SSL session or via one-time Airo pre-start console/command if port `3306` is private to Airo containers.
3. **Import Clean Production Dataset (Zero Local Phase C/D Test Pollution):**
   - Source **only** from the immutable, SHA-256 verified Phase B BSON EJSON backup (`d:\SK SuccessCode\backups\mongo-backup-2026-12-28T11-04-38-596Z`, `40` files, `manifestSha256: a2cb876f...`) â€” never from `sk_keycode_dev`.
   - Confirm scope with owner before execution (`import-from-backup.js` full clean `633`-doc merge with zero sessions vs clean production-only subset + curriculum), verify empty target precondition (`--preview`), then run `--execute --confirm-import` inside transaction (`0` sessions imported, forcing clean fresh production login).
4. **Post-Import Production Verification (Read-Only):**
   - Run all `36` FK orphan checks, schema version `001` check, `0` duplicate unique keys, canonical `AdminSK4679` verification, and `bcryptjs` hash validation before allowing public traffic.

### 3.3 Backup & Rollback Strategy
- **MongoDB Atlas Preserved Untouched:** `sk_keycode_dev` and `sk_keycode_prod` remain untouched read-only fallbacks until post-cutover stability is confirmed.
- **Pre-Cutover MySQL Snapshot:** Before writing to Airo production MySQL or running future `002_*.sql` migrations, run `NODE_ENV=production node backend/shared/backup-mysql.js --label=pre-cutover` (or Airo Dashboard DB Export) to an **external directory outside the Git repository** (`D:\SK SuccessCode\backups\`). Note `backup-mysql.js` defaults `outDir` to `d:/SK SuccessCode/backups` and passes `--ssl-mode=REQUIRED` when `MYSQL_SSL` is enabled.
- **Code Rollback:** Maintain `checkpoint/mongo-baseline` (`8dd9b0b` on `main`) and `checkpoint/phase-a-b-verified` (`7e18e91`) Git tags so GitHub branch rollback + Airo redeploy takes minutes without touching DB backups.

---

## 4. GoDaddy Airo Deployment & Git Readiness Plan (GitHub -> Airo, Domain `skclasses.in`)

### 4.1 Server, Build & Routing Architecture Audit
- **Monorepo Layout:** Root [package.json](./package.json) uses npm workspaces (`frontend` + `8` microservices + `backend/shared`) and root `package-lock.json`.
- **Airo Build & Start Commands:**
  - **Root Directory:** `.`
  - **Install Command:** `npm ci` *(note: avoid Windows/OS mismatch in optional deps; Linux Airo resolves cross-platform packages)*
  - **Build Command:** `npm run build` *(executes `next build` in `frontend`; **requires outbound HTTPS during build** to `fonts.googleapis.com` for `next/font/google` `Inter`, `Plus Jakarta Sans`, `JetBrains Mono`, `Playfair Display`)*
  - **Start Command:** `node server.js` (or `npm start`)
  - **Port & Host Binding:** Binds `0.0.0.0` (`process.env.HOST || '0.0.0.0'`) and Airo-injected `process.env.PORT`.
- **Request Routing & Proxy Compatibility ([`server.js`](./server.js)):**
  - `rootApp.set('trust proxy', 1)` enables proper client IP rate-limiting and `x-forwarded-proto === 'https'` detection so `authMiddleware.js:186` sets `Secure` on the `HttpOnly; SameSite=Lax` `sk_session` cookie over TLS.
  - `httpServer.keepAliveTimeout = 65000` and `headersTimeout = 66000` align with reverse proxies to avoid upstream `502` resets.
  - Routes `/livez`, `/readyz`, `/health`, and `/svc/{auth,notes,editor,progress,practice,contact,chatbot,admission}` in-process **before** passing remaining UI requests to Next.js (`nextApp.getRequestHandler()`). (`frontend/app/svc/[service]/[...path]/route.ts` is only hit during standalone `next dev`.)
  - Unknown `/svc/*` paths return JSON `404`; error middleware suppresses stack details in `NODE_ENV=production`.
  - Graceful `SIGTERM`/`SIGINT` drains HTTP connections and calls `disconnectDB()` (`closeMysqlPool`) cleanly within a `10s` failsafe timer.

### 4.2 Required Production Environment Variables (Names Only â€” Zero Secret Values)
| Category | Variable Names | Production Notes |
|---|---|---|
| **Runtime & Server** | `NODE_ENV`, `PORT`, `HOST` | Set `NODE_ENV=production`; `PORT` injected by Airo (`HOST=0.0.0.0` default) |
| **Hosted MySQL** | `MYSQL_HOST` (`_PROD`), `MYSQL_PORT` (`_PROD`), `MYSQL_DATABASE` (`_PROD`), `MYSQL_USER` (`_PROD`), `MYSQL_PASSWORD` (`_PROD`), `MYSQL_SSL`, `MYSQL_SSL_REJECT_UNAUTHORIZED`, `MYSQL_SSL_CA_PATH`, `MYSQL_CONNECTION_LIMIT` | Or `MYSQL_URL_PROD` DSN; set `MYSQL_SSL=true` if Airo enforces TLS; recommended `MYSQL_CONNECTION_LIMIT=10`â€“`15` |
| **Auth & Cookies** | `SESSION_SECRET`, `JWT_SECRET` | **Must be identical** cryptographic random strings (`>= 48` hex bytes) so Next.js Edge middleware and Express services verify the same `sk_session` JWT |
| **Origins & Domain** | `FRONTEND_URL`, `CORS_ORIGIN` | Staging: preview URL; Cutover: `FRONTEND_URL=https://skclasses.in` (no trailing slash), `CORS_ORIGIN=https://skclasses.in,https://www.skclasses.in` |
| **Admin Account** | `ADMIN_USER_ID`, `ADMIN_EMAIL` *(bootstrap-only `ADMIN_INITIAL_PASSWORD` removed after rotation)* | Keep `AdminSK4679` and `skclassess1@gmail.com`; rotate password live and delete `ADMIN_INITIAL_PASSWORD` from Airo env |
| **Chatbot (Groq)** | `GROQ_API_KEY`, `GROQ_MODEL` | Server-side only; verify non-buffered SSE on Airo proxy |
| **Email (Brevo)** | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `OWNER_EMAIL` | Authorize Airo outbound IP in Brevo Security (`401` otherwise) |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, optional `GOOGLE_REDIRECT_URI` | Leave `GOOGLE_REDIRECT_URI` blank to support preview + `skclasses.in` dynamically, and whitelist both callback URLs in Google Cloud Console |
| **Public Institute Vars** | `NEXT_PUBLIC_INSTITUTE_NAME`, `NEXT_PUBLIC_INSTITUTE_TYPE`, `NEXT_PUBLIC_INSTITUTE_FOUNDER`, `NEXT_PUBLIC_INSTITUTE_DESIGNATION`, `NEXT_PUBLIC_INSTITUTE_ADDRESS`, `NEXT_PUBLIC_INSTITUTE_PHONE`, `NEXT_PUBLIC_INSTITUTE_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Baked into client bundle during `npm run build` (rebuild required if changed) |

### 4.3 Git Hygiene & Secret Exclusion Audit
- **Current Tracked Files (`git ls-files`):** `0` `.env` files, `0` SQL data dumps, `0` EJSON/JSON backups, `0` `.sqlite`/`.db` files tracked (`only .env.example templates and backend/shared/migrations/001_initial_schema.sql`).
- **Identified `.gitignore` Gap ([`.gitignore`](./.gitignore)):** Currently ignores `.env`, `backend/**/.env`, `frontend/.env.local`, `*.sqlite`, `*.db`, `.next/`, `node_modules/` â€” **missing explicit patterns for `backups/`, `*.dump`, `*.ejson`, `*.sha256`, and `mysql-*.sql`**. Adding these rules (while preserving `!backend/shared/migrations/*.sql`) before any Phase E commit prevents accidental data/backup leakage if dumps are ever created under the workspace directory.
- **No Vercel Configuration:** Zero Vercel config files or dependencies are used; deployment flows strictly **GitHub -> GoDaddy Airo -> `skclasses.in`**.

### 4.4 Airo-Specific Compatibility Risks
1. **Dynamic / Shared Egress IP for Brevo:** GoDaddy Airo container outbound IPs can fail Brevo's Authorized IP security check (`401 unauthorized`), blocking production OTP registration (`devOtp` disabled in `production`) and reset emails until Brevo IP settings or Airo egress IP are aligned.
2. **Reverse Proxy Buffering on SSE (`/svc/chatbot/api/chatbot/stream`):** Even with `X-Accel-Buffering: no`, Airo's edge reverse proxy could buffer chunks; must test incrementally with `curl -N` and live Chrome on the Airo preview URL.
3. **Ephemeral Container Filesystem:** `editor-service` uses `os.tmpdir()` transiently and cleans up immediately in `finally`; user uploads/state persist strictly in MySQL, matching Airo ephemeral filesystem limits.
4. **Google Fonts Network Dependency During `npm run build`:** Airo build workers require internet access to `fonts.googleapis.com`; verify clean build in Airo build logs.
5. **Dual-Env Local File Cleanup Check:** `.env`, `frontend/.env.local`, and `backend/auth-service/.env` exist locally in `.gitignore`; ensure none are ever forced into Git (`git add -f`).

---

## 5. Remediation Plan for Outstanding Phase D Findings

| Phase D Finding | Root Cause & Current Evidence | Planned Remediation (Requires Approval in Phase E-1) |
|---|---|---|
| **C++ Snippet `JSCPP` Parse Failure (`FAIL`)** | `editor-service` uses `g++` if present on host, else falls back to `JSCPP` (`^2.0.1`). Read-only probe proved `#include <iostream>\nusing namespace std;\nint main(){ cout << 42 << endl; }` passes (`exitCode: 0`), whereas `#include <iostream>\nint main(){ std::cout << 42; }` throws `JSCPP` `Parsing Failure`. On Airo (Node runtime likely without `g++`), user code written with `std::` scope syntax fails. | Keep native `g++` primary when available; in `executeCppOrCJSCPP` (`backend/editor-service/src/index.js`), document the fallback subset clearly and add a targeted `JSCPP` diagnostic/fallback message (plus optional safe preprocessing of common `std::cout`/`std::cin`/`std::cerr`/`std::endl` when `using namespace std;` is added â€” while failing honestly if unsupported STL headers like `<vector>`/`<algorithm>` are used without `g++`). |
| **Non-Interactive `npm run lint` Blocked (`BLOCKED`)** | `eslint` and `eslint-config-next` are not present in `frontend/package.json` or `node_modules/`, and `frontend/.eslintrc.json` does not exist; `next lint` prompts interactively and exits `1`. | Add `"eslint": "^8.57.0"` and `"eslint-config-next": "14.2.21"` to `frontend/package.json` `devDependencies`, create `frontend/.eslintrc.json` (`{"extends": ["next/core-web-vitals"]}`), run `npm install` + `npm run lint --workspace=frontend`, and fix any surfaced warnings/errors before commit. |
| **Java Execution (`BLOCKED`)** | Node hosting lacks JDK (`javac`/`java`); `executeJavaUnavailable()` returns HTTP `200`, `exitCode: 1` with clear message (`JDK Unavailable`). | Keep documented cleanly as unsupported on Airo Node.js hosting without misleading success output; align CodeLab Java UI note if desired. |
| **Brevo Mailer (`BLOCKED`)** | External Brevo API returned `401 unauthorized` (`unrecognised IP address 152.59.111.92`). | Whitelist development/Airo outbound IP(s) in Brevo -> Security -> Authorised IPs (or confirm static egress IP / SMTP relay fallback policy with owner), then re-test live email delivery before enabling public registration in production. |
| **Google OAuth Callback Exchange (`BLOCKED`)** | `GET /api/auth/google/url` passes (`200`), while `/api/auth/google/callback` code-for-token exchange requires interactive Google Sign-In browser consent on registered origin. | Register preview origin + `https://skclasses.in/svc/auth/api/auth/google/callback` in Google Cloud Console and execute live interactive browser sign-in test on Airo Preview URL. |
| **`npm run db:verify` Exit 1 on Live DB (`FAIL`)** | `verify-mysql-import.js` asserts exact equality with the static Phase B EJSON import counts (`sessions: 0`, etc.), which naturally diverge once users sign in or chat. | Keep `verify-mysql-import.js` unmodified as the **Phase B fresh-import verifier**, and add a separate non-mutating runtime DB health script (running schema version + all `36` FK orphan checks + uniqueness + bcrypt checks) for ongoing Phase D/E validation. |

---

## 6. Readiness Criteria (`PASS` / `FAIL` / `BLOCKED` Gate Checklist)

### Pre-Commit & Pre-Deploy Gate (Must Be `PASS` Before Pushing/Deploying)
- [ ] **PASS:** Approved Phase E-1 fixes applied (`gitignore` backup/dump exclusions, ESLint config + clean `npm run lint`, C++ `JSCPP` hint/fix, optional `seedDefaultAccountsIfEmpty` production guard).
- [ ] **PASS:** `npm run build`, `npx tsc --noEmit`, `npm run lint --workspace=frontend`, and `36`-file backend `node -c` checks pass after final edit.
- [ ] **PASS:** `git status` and `git ls-files` confirm zero `.env`, password, hash, `.sql` data dump, or backup files staged.
- [ ] **PASS:** Local `sk_keycode_dev` Phase D backend + unified server + DB integrity (`36` FK orphan checks) suites pass after Phase E-1 edits with zero untouched data mutation.

### GoDaddy Airo Staging / Preview Gate (Must Be `PASS` Before DNS Cutover)
- [ ] **PASS:** Airo Hosted MySQL created cleanly, `npm run db:migrate` applied cleanly (`32` tables, version `001`), approved initial production dataset imported cleanly from verified Phase B backup (zero local test/dev session data), and `36` FK orphan checks return `0` orphans.
- [ ] **PASS:** Airo Preview URL build (`npm run build`) completes with Google Fonts, `/livez` = `200`, `/readyz` = `200` (`database.provider: "mysql"`, `sslEnabled` as configured), all `8` `/svc/*/health` = `200`.
- [ ] **PASS:** Admin password rotated on production DB via `/api/auth/admin/change-password`, `ADMIN_INITIAL_PASSWORD` removed from Airo env, old admin tokens rejected (`401`), new login succeeds (`200`).
- [ ] **PASS:** Brevo outbound IP authorized; live OTP registration email, forgot-password reset email, and contact email verified **PASS** in `NODE_ENV=production`.
- [ ] **PASS:** Interactive Google OAuth sign-in verified end-to-end on Airo preview/production callback URL.
- [ ] **PASS:** Chatbot `/svc/chatbot/api/chatbot/stream` SSE incremental chunking verified live through Airo proxy (`curl -N` / Chrome DevTools).

### Production Cutover Rollback Plan
1. **Before cutover:** Snapshot Airo MySQL (`backup-mysql.js --label=pre-cutover` or Airo export) to external backup folder; keep MongoDB Atlas and Phase B backup (`manifestSha256: a2cb876f...`) untouched.
2. **Application failure after merge/deploy:** Revert Git branch / redeploy tagged baseline in Airo (`checkpoint/mongo-baseline` `8dd9b0b` if reverting to MongoDB, or last green commit on `main`) and update Airo env vars accordingly.
3. **Database schema or data issue during MySQL cutover:** Restore pre-cutover Airo MySQL snapshot into a clean DB or truncate & re-run clean `001` migration + verified EJSON import before opening traffic.

---

## 7. Next Approval Needed

This audit and plan modifies zero runtime/code files and performs no database writes or pushes. Upon your explicit approval, **Phase E-1** will implement only the targeted pre-deployment fixes (`.gitignore` hardening, ESLint config, C++ fallback UX improvement, and non-mutating runtime FK check script) and re-verify locally before preparing Git commits and GoDaddy Airo staging.
