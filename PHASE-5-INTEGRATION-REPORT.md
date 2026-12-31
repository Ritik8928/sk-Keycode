# PHASE 5 — INTEGRATION REPORT

**Project:** SK KeyCode (`sk-keycode-python/`)  
**Scope:** Admin UI/UX Stabilization, AI Tutor & Groq API, Student/Admin Login Role Detection, Email OTP Role Workflows, Brevo Transactional Email, Google OAuth, and External Integrations Audit

---

## 1. Admin Panel UI/UX Fix

### Root Causes Identified
1. **`base.css` Scrollbar & Modal Gutter Race:** `html` and `body` both set `overflow-x: hidden` (which disables `position: sticky` in Chromium) and `.sk-modal-open` + `.sk-modal-open body` re-applied `scrollbar-gutter: stable`, reserving a double right gutter (~30.67 px) and shrinking `main#admin-root` by `-15.34px` whenever an admin modal opened.
2. **`admin.css` Alignment & Sticky Bounds:** `.adm-p-wrapper` used `max-width: 1400px; padding: 20px 20px 64px` (slightly mismatched against `.sk-nav-inner` at `1380px` with `16px` horizontal padding) and lacked `width: 100%; min-width: 0;` across `.adm-shell`, `.adm-content-col`, `.adm-section-head`, `.adm-panel`, `.adm-table-wrap`, and `min-width: 100%` on `.adm-table`.
3. **1280×800 Sticky Sidebar & Enquiry FAB Overlap:** Fixed bottom-left WhatsApp `.sk-whatsapp-fab` could overlap Admin sidebar controls, and `.adm-sidebar` lacked `max-height: calc(100vh - 96px); overflow-y: auto` on shorter laptop viewports.
4. **Long Lists & Modal Workflow:** Tables lacked client-side pagination, and Users & Roles lacked confirmation/OTP workflow UI and distinct **Remove Admin** actions.

### Actual Fixes Implemented
- [base.css](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/css/base.css): Switched `html` and `body` from `overflow-x: hidden` to `overflow-x: clip`, and scoped `html.sk-modal-open { overflow: hidden; }` cleanly so `scrollbar-gutter: stable` on `html` keeps page width locked with **0.00px shift** when modals open.
- [admin.css](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/css/admin.css): Aligned `.adm-p-wrapper` to `max-width: 1380px; width: 100%; padding: 20px 16px 84px`, unified `.adm-shell, .adm-layout` with `width: 100%; grid-template-columns: 244px minmax(0, 1fr)`, enforced `width: 100%; min-width: 0;` across panels and table wrappers, constrained sticky `.adm-sidebar` vertical height (`calc(100vh - 96px)`), tightened `.adm-table` cell sizing (`0.83rem; padding: 10px 10px`) for desktop fit, and added `.adm-pagination`, `.adm-warning-box`, and `.adm-otp-error` styles.
- [admin-core.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/admin-core.js) & [admin.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/admin.js): Added `.adm-shell` class on shell mount, paginated Students, Registrations, Admissions, Enquiries, Notes, and Users & Roles tables (10 rows/page with Prev/Next and clamped page numbers), kept `sk-whatsapp-fab` omitted on `/admin` in [shell.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/shell.js), and shortened the Super Admin protected badge to `Super Admin (Protected)` with hover title to prevent right-edge badge clipping at `1280x800`.

### Browser Verification Summary (`1280x800`, `1440x900`, `768x1024`, `375x812`)
- Measured **0.00px** horizontal shift across all 12 tabs (`main#admin-root` locked at `1264.67px`, `.adm-sidebar` `244px`, `form#adm-create-stu-form` `927.333px` at `1280x800`).
- Zero-result filter (`"zzzznomatch999"`) caused **0.00px** container shrink.
- Edit Student modal re-verification (`1280x800`, cache-busted): **0.00px** width shift while modal open (`1264.67px` -> `1264.67px`).
- Mobile (`375x812`) and Tablet (`768x1024`) stacked cleanly with zero horizontal page overflow.
- `.sk-whatsapp-fab` confirmed absent on `/admin` (zero sidebar overlap).

---

## 2. AI Tutor & Groq API Integration

### Root Causes Identified
1. Missing `sk-keycode-python/backend/.env` left `GROQ_API_KEY` empty when running Python standalone.
2. Default model in `config.py` and `.env.example` pointed to `llama-3.3-70b-versatile`, which returns HTTP `404 model_not_found` on the current Groq account.
3. Reasoning models (`openai/gpt-oss-20b` / `openai/gpt-oss-120b`) consumed low token budgets on hidden reasoning when `reasoning_effort` was unset, producing empty `message.content`.
4. `chatbot_bp.py` contained `_build_fallback_reply()` that silently returned hardcoded dummy answers on errors or missing keys, and lacked rate limiting.
5. `shell.js` and `chatbot.js` had unsequenced async Markdown renders (`setInterval` race), lacked request timeouts, and `loadWidgetHistory()` rebuilt the entire widget DOM.

### Actual Fixes Implemented
- [config.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/config.py) & [.env.example](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/.env.example): Updated default `GROQ_MODEL` to `openai/gpt-oss-20b`.
- [chatbot_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/chatbot_bp.py): Removed `_build_fallback_reply()` entirely, updated `_FALLBACK_MODELS` to verified Groq models (`openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `llama-3.1-8b-instant`), set `reasoning_effort: "low"` and `max_tokens: 2048` for `openai/gpt-oss-*` models, added `SlidingWindowLimiter` (`40/5m` per IP, `25/5m` per session), and returned honest `503` / `504` / `429` / `502` JSON errors (and SSE `error` events on `/stream`) without persisting failed replies.
- [shell.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/shell.js), [chatbot.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/chatbot.js), & [shell.css](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/css/shell.css): Added monotonic render sequence guards (`WIDGET_RENDER_SEQ` / `renderSeq`), 35s `AbortController` timeouts, auth-change session reset, partial-DOM history updates without destroying widget input focus, disabled busy states, error styling (`.sk-chat-msg-error`), and Retry buttons. Kept floating AI Tutor FAB active across portal pages (including `/admin`) and hidden only on `/chatbot`.

### Live Verification Results
- `GET /api/chatbot/health` -> `200 OK`, `database.connected: true`, `groqConfigured: true`.
- `POST /api/chatbot/message` (live Groq `openai/gpt-oss-20b`) -> `200 OK`, real non-dummy technical responses in both Python probe and Chrome UI (`#sk-widget-fab` on `/` and `/chatbot`).
- `POST /api/chatbot/stream` -> `200 OK`, 8 SSE chunks streamed cleanly.
- Missing key / Groq timeout unit tests -> `503` and `504` with zero stored assistant messages.

---

## 3. Student Login & Role Detection Fix

### Root Causes Identified
1. During prior Browser Agent testing (`2026-12-31 04:41 UTC`), accounts `SKS-0001-2026` (Aarav Sharma) and `SKS-9001-2026` (`ui.test.student@example.com`) in `sk_keycode_phase4_test` were promoted to `role='ADMIN'` and assigned `admin_user_id = studentId` via direct `PATCH`, causing Student Login to block them with HTTP `403` (`"Please use the Admin Login option to sign in as administrator."`).
2. `user_repo.find_by_login_identifier(..., login_type="ADMIN")` checked `admin_user_id` and `student_id` but did not check `LOWER(email)`, whereas the Admin Login UI prompted for email or ID.
3. `login.html` / `auth-login.js` relied solely on transient toast notifications for login errors.
4. `auth-reset.js` only parsed `?mode=admin`, while `admin_forgot_password` sent links with `?role=admin`.

### Actual Fixes Implemented
- Restored `6b313fb84e064a12de8d4744` (`SKS-0001-2026`) and `c50fbd5c8f8459f6e8cbfff4` (`SKS-9001-2026`) in `sk_keycode_phase4_test` back to `role='STUDENT', admin_user_id=NULL`, revoked active sessions, and logged `ADMIN_ACTION` audit entries without deleting their accounts (`sk_keycode_dev` already had `SKS-0001-2026` as `STUDENT`).
- [user_repo.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/repositories/user_repo.py): Updated `ADMIN` identifier lookup to accept `LOWER(email)` alongside `admin_user_id` / `student_id`, and added `count_admins()`.
- [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py): Preserved strict separation (`403` on Student Login for ADMIN accounts; `401` on Admin Login for STUDENT accounts), and blocked ADMIN accounts on student `verify_reset_otp`.
- [login.html](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/auth/login.html), [auth.css](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/css/auth.css), [auth-login.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/auth-login.js), & [auth-reset.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/auth-reset.js): Added inline `#login-error-banner` (cleared cleanly on tab switches), synced error text, and supported both `mode=admin` and `role=admin`.

---

## 4. Admin Role Assignment & Removal with Email OTP

- [portal_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/portal_bp.py): Blocked direct role changes on `PATCH /api/auth/admin/students/<id>` with HTTP `403`, added `_is_protected_primary_admin()` guarding `AdminSK4679` (`skclassess1@gmail.com`) and preventing admin deletion before revocation, and implemented rate-limited `POST /api/auth/admin/users/<user_id>/role/request-otp` and `POST /api/auth/admin/users/<user_id>/role/verify-otp`.
- [session_repo.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/repositories/session_repo.py): Added `lock: bool = False` (`FOR UPDATE` row locking) to `find_signup_verification_by_email()`.
- [admin.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/admin.js): Added visible **Grant Admin** and **Remove Admin** actions, 2-step confirmation modal with privilege warning checkbox, and 6-digit Email OTP verification interface (with 30s resend cooldown and inline error handling).

---

## 5. Brevo Email Integration Audit & Fixes

| Flow | Backend Status | Verification & Notes |
| --- | --- | --- |
| Student Registration OTP (`POST /api/auth/register/send-otp`) | Updated in [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py) & [auth-register.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/auth-register.js) | Fails closed with HTTP `502` on Brevo failure; removed `devOtp` & pre-send DB OTP write. |
| Student Password Recovery (`POST /api/auth/forgot-password`) | Updated in [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py) & [auth-forgot.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/auth-forgot.js) | Fails closed with HTTP `502` on Brevo failure; removed `devOtp` & `devResetToken`. |
| Admin Password Recovery (`POST /api/auth/admin/forgot-password`) | Updated in [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py) & [auth-forgot.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/auth-forgot.js) | Fails closed with HTTP `502` and stores no `ADMIN_RESET` token if Brevo fails; `?role=admin` link parsed cleanly. |
| Admission Apply & Admin Status Emails (`admission_bp.py`) | Added in [admission_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/admission_bp.py) | Sends applicant confirmation, owner notification, and `APPROVED`/`REJECTED` decision emails with honest `emailSent`/`ownerNotified`/`emailNotice` fields. |
| Contact & Enquiry Notifications (`contact_bp.py`) | Updated in [contact_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/contact_bp.py) | Exposes accurate `emailSent`, `ownerNotified`, and `emailNotice` without claiming email delivery when Brevo fails. |
| Admin Assign / Remove Role OTP (`portal_bp.py`) | Implemented in [portal_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/portal_bp.py) | Sends OTP via Brevo before storing OTP hash; aborts with HTTP `502` if delivery fails. |

**External Brevo Environment Limitation Observed:** Calling `POST https://api.brevo.com/v3/smtp/email` from the local machine (`2409:40c0:...` IPv6 / `152.58.3.239` IPv4) returns HTTP `401` (`unrecognised IP address ... add the new IP address in https://app.brevo.com/security/authorised_ips`). All Brevo-protected OTP endpoints now honestly return HTTP `502` instead of faking success.

---

## 6. Google OAuth Integration Verification

- [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py) & [config.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/config.py): Replaced dead `:3000` origin fallback with `http://127.0.0.1:5000`, `http://localhost:5000`, active `request.host_url`, and allowlisted `FRONTEND_URL` / `CORS_ORIGIN`. Added HMAC-SHA256 state signing + 600s `iat` expiry + HttpOnly `SameSite=Lax` cookie `sk_oauth_state` validation on `/api/auth/google/url` and `/api/auth/google/callback`.
- **Verified Live & Automated:** `GET /api/auth/google/url?origin=http://127.0.0.1:5000` returns HTTP `200`, signed `state`, `redirectUri=http://127.0.0.1:5000/api/auth/google/callback`, and sets `sk_oauth_state`. Tampered/missing `state` redirects to `/auth/login?error=google_invalid_state`. Clicking `"Continue with Google"` in Chrome successfully reached `accounts.google.com` OAuth consent, where Google returned `redirect_uri_mismatch` solely because `http://127.0.0.1:5000/api/auth/google/callback` is not listed in Google Cloud Console's production Authorized Redirect URIs (`https://skclasses.in/api/auth/google/callback`).

---

## 7. External Integrations Audit

| Integration | Status | Notes |
| --- | --- | --- |
| **MySQL 8.0.46 (`127.0.0.1:3306`)** | Connected & Verified | Both `sk_keycode_dev` and `sk_keycode_phase4_test` (32 tables, 36 FKs) tested via PyMySQL. |
| **Groq REST API (`openai/gpt-oss-20b`)** | Live & Verified | Server-side `GROQ_API_KEY`; non-streaming & SSE streaming verified live. |
| **Brevo API v3** | Blocked by IP Allowlist | Key present server-side; requires authorizing server/cPanel outbound IP in Brevo (`authorised_ips`). |
| **Google OAuth 2.0** | HMAC State Hardened | Ready for `https://skclasses.in/api/auth/google/callback`; localhost callback requires Google Console URI allowlist if tested interactively. |
| **External Code Sandbox (`SANDBOX_RUNNER_URL`)** | Unconfigured (`""`) | Intentional: C/C++ (JSCPP), Python (Pyodide), JS (Web Worker), SQL (`sql.js`) run client-side in Web Workers; `/api/editor/run` rejects unsafe local execution on Java/unconfigured server runtimes honestly. |
| **Frontend CDNs (`cdn.jsdelivr.net`, `fonts.googleapis.com`)** | Preserved | `chart.js`, `marked`, `dompurify`, `highlight.js`, `monaco-editor`, `jspdf`, `html2canvas`, `canvas-confetti`, `pyodide`, `sql.js`, `jscpp` verified over HTTPS cleanly; WhatsApp links use `https://wa.me/91...` from `config.js`. |
