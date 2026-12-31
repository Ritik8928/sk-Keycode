# PHASE 5 — SECURITY VERIFICATION REPORT

**Project:** SK KeyCode (`sk-keycode-python/`)  
**Scope:** Role Separation, Admin Privilege Escalation/Revocation Controls, Email OTP Security, OAuth State CSRF Protection, Input Validation, Secret Hygiene, and Test Results

---

## 1. Security Vulnerabilities Identified & Remediated

| Finding | Risk | Fix & Verification |
| --- | --- | --- |
| **Direct Role Escalation via `PATCH /api/auth/admin/students/<id>`** | High | Any authenticated admin request could mutate `"role": "ADMIN"` without confirmation or OTP, and previously wrote `admin_user_id = studentId` (locking promoted students as protected admins). Now rejected with HTTP `403` in [portal_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/portal_bp.py); profile edits remain compatible when `role` is unchanged. |
| **OTP / Reset Token Exposure & Pre-Delivery Creation** | High | `register_send_otp` and `forgot_password` previously stored valid OTPs/tokens even when Brevo delivery failed and returned `devOtp` / `devResetToken` in non-prod JSON. Now `send_brevo_email` executes *before* persistence; failure aborts with HTTP `502` and stores zero OTP/reset records; zero OTPs/tokens are ever returned or logged. |
| **Student Password Recovery on Admin Account in `verify_reset_otp`** | Medium | `verify_reset_otp` in [auth_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/auth_bp.py) now explicitly returns `403` if the target resolves to an `ADMIN` account (`ADMIN_RESET` flow required). |
| **Unsigned Google OAuth `state` Parameter** | Medium-High | `/api/auth/google/callback` previously trusted arbitrary JSON/base64 `state` without cryptographic verification. Now signed with HMAC-SHA256 (`SESSION_SECRET`), timestamped (`600s` TTL), nonce-bound via HttpOnly `SameSite=Lax` cookie `sk_oauth_state`, and rejected on mismatch/tamper/missing cookie with `/auth/login?error=google_invalid_state`. |
| **Unbounded Chatbot API Calls & Unauthenticated Admin Delete Protection** | Medium | Added `SlidingWindowLimiter` (`40/5m` IP, `25/5m` session) on [chatbot_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/chatbot_bp.py) and blocked `admin_delete_student` from deleting any `ADMIN` or primary Super Admin account without prior OTP role revocation. |

---

## 2. Admin Role Assignment & Removal OTP Controls (`portal_bp.py`)

Endpoints implemented in [portal_bp.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/blueprints/portal_bp.py):
- `POST /api/auth/admin/users/<user_id>/role/request-otp`
- `POST /api/auth/admin/users/<user_id>/role/verify-otp`

Security controls enforced server-side:
1. **Authorization & Primary Admin Protection:** Both endpoints enforce `@authenticate_token` + `@require_admin`. `_is_protected_primary_admin()` protects `AdminSK4679` (`skclassess1@gmail.com`) with HTTP `403`. `REVOKE_ADMIN` also blocks self-demotion (`403`) and revoking the last remaining admin using locked `SELECT COUNT(*) ... FOR UPDATE` (`count_admins(lock=True)`).
2. **Explicit Confirmation & Fail-Closed Brevo Delivery:** Requests require `"confirmed": true` (`400` otherwise). Brevo email delivery is sent to the target user's registered email address *before* writing `signup_verifications` (`role_otp:<ACTION>:<user_id>`); email delivery failure aborts with HTTP `502`.
3. **Single-Use & Expiration:** OTPs expire after `10 minutes` (`utc_now_naive() + timedelta(minutes=10)`), are hashed via SHA-256 (`hash_reset_token`), verified under `FOR UPDATE` row lock via [session_repo.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/repositories/session_repo.py), and immediately deleted (`DELETE ...` checking `deleted_rows == 1`) before applying the role mutation.
4. **Brute-Force & Flood Protection:**
   - `@_role_otp_request_limiter` (max `20/15m` IP, `6/15m` target user) + `30s` resend cooldown while an unattempted OTP is active (`429`).
   - `@_role_otp_verify_limiter` (max `30/15m` IP, `10/15m` target user) + persistent `attempts >= 5` lockout in `signup_verifications` (attempt counter increments commit independently of role mutation rejection, returning `429` at 5 failures even if the valid OTP is later entered).
5. **Privileged Session Revocation:** Both `GRANT_ADMIN` and `REVOKE_ADMIN` call `session_repo.revoke_active_sessions_for_user(target["id"], conn=conn)` inside the transaction so all existing sessions/tokens are invalidated (`revoked_at = UTC_TIMESTAMP(3)`).
6. **Audit Trail (`admin_activities`):** Every completed role change records `ADMIN_ACTION` with actor label/ID, action (`GRANT_ADMIN` / `REVOKE_ADMIN`), target name/student ID/record ID, OTP verification status, UTC timestamp, and count of revoked sessions.

---

## 3. Existing Security Controls Verified

- **Role Login Separation:** Student Login (`loginType="STUDENT"`) rejects `ADMIN` accounts (`403`); Admin Login (`loginType="ADMIN"`) accepts `ADMIN` accounts by `AdminSK4679`, `student_id`, or `LOWER(email)` and rejects non-admin accounts (`401`).
- **Password Hashing:** `bcrypt` (`4.2.0`) with `$2a$`/`$2b$`/`$2y$` compatibility verified in unit tests.
- **CSRF Origin Guard & Security Headers:** Enforced in [__init__.py](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/backend/app/__init__.py) for cookie-authenticated unsafe requests; foreign origins rejected.
- **Credential Hygiene:** `.env` files are gitignored (`git status -s` verified zero tracked secrets); zero API keys, password hashes, or OTP values appear in frontend source, API responses, or logs.

---

## 4. Security & Functional Tests Executed

| Suite / Check | Scope & Conditions | Result |
| --- | --- | --- |
| **Pytest Suite** (`backend/tests/`, run after final edit) | 24 automated tests (`test_app_parity.py`, `test_security_and_validation.py`, `test_phase5_features.py`); DB/HTTP upstream calls mocked for unit isolation in `test_phase5_features.py` & security specs | **24 PASSED, 0 failed, 0 skipped** |
| **Live Role & Login Check** (`setup_phase5_browser_accounts.py` + `live_verify_phase5.py`) | Real MySQL `sk_keycode_phase4_test` & live Flask `http://127.0.0.1:5000`; verified `SKS-0001-2026`, `SKS-9001-2026` as `STUDENT`, `AdminSK4679` by ID & email as `ADMIN`, tamper `state` redirect (`302`), Brevo IP failure (`502` with 0 OTP rows written) | **PASSED** |
| **Live Chrome Role & Modal Flow** (`browser` subagent at `1440x900` & `1280x800`) | Synthetic accounts `PHASE5-STU-2026` & `PHASE5-ADM-2026` (deleted after test); verified `403` wrong login tab error, `Super Admin (Protected)` badge on `AdminSK4679`, confirmation checkbox warning, and fail-closed `502` OTP abort with zero role change | **PASSED** |

---

## 5. Remaining Limitations

1. **Live End-to-End Brevo OTP Delivery:** Because Brevo rejects the local outbound IP (`2409:40c0:...` / `152.58.3.239`), sending a real OTP email over SMTP/REST to complete live Grant/Remove Admin verification in a browser cannot deliver until the host IP is added to Brevo Authorised IPs; the full OTP generation/verification/revocation/audit state machine is verified via mocked-mailer tests (`test_direct_patch_role_bypass_blocked_and_role_otp_workflow`).
2. **Google OAuth Interactive Completion:** Local interactive consent stops at Google's `redirect_uri_mismatch` page unless `http://127.0.0.1:5000/api/auth/google/callback` is temporarily registered in Google Cloud Console; state signing/verification and `sk_oauth_state` cookie binding were verified live.
3. **Final Badge Label Tweak:** `Users & Roles` protected label text was shortened from `"Primary Super Admin (Protected)"` to `"Super Admin (Protected)"` in [admin.js](file:///d:/SK%20SuccessCode/sk-keycode/sk-keycode-python/public_html/assets/js/pages/admin.js#L396) after the `1280x800` Chrome screenshot caught ~2–4px clipping on the card edge; pytest re-ran and passed after that edit, though the table screenshot was not re-captured after that label edit.
