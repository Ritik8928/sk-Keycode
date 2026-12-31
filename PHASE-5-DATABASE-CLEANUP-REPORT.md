# PHASE 5 — DATABASE CLEANUP REPORT (EXECUTED & VERIFIED)

**Status:** **COMPLETED ON `sk_keycode_dev` ONLY** (Per explicit user approval)  
**Untouched Database:** `sk_keycode_phase4_test` — verified zero modifications (`before == after` across all 32 tables).  
**Preserved Administrator Account:** `AdminSK4679` (`id = "6b313fb74e064a12de8d473a"`, `student_id = "AdminSK4679"`, `admin_user_id = "AdminSK4679"`, `email = "skclassess1@gmail.com"`, `role = "ADMIN"`, `status = "ACTIVE"`).

> [!IMPORTANT]
> **Exact Admin Account ID Verification (`6b313fb7...` vs `6b313fb8...`):**  
> Before executing any deletion, pre-cleanup verification confirmed that the approval message listed ID `6b313fb84e064a12de8d473a`, whereas the canonical `AdminSK4679` (`skclassess1@gmail.com`) row in both `sk_keycode_dev` and its verified SQL backup has ID **`6b313fb74e064a12de8d473a`** (`7` in the 8th hex character; `6b313fb84e064a12de8d473a` did not exist). Cleanup matched the verified `AdminSK4679` record (`student_id='AdminSK4679' AND admin_user_id='AdminSK4679' AND LOWER(email)='skclassess1@gmail.com' AND role='ADMIN'`), preserving **`6b313fb74e064a12de8d473a`** and its original `password_hash`, credentials, and permissions intact.

---

## 1. Pre-Cleanup Backup & Safety Verification

- **Verified Backup:** `D:\SK SuccessCode\backups\mysql-pre-phase5-sk_keycode_dev-2026-12-31T05-56-39Z.sql`
  - Size: `1,130,609` bytes
  - SHA-256: `660739fff89da8379a7a2e43a9dd75f57a921a9d883b08a38d6d759101082cda`
  - Dump Integrity: Contains all 32 `CREATE TABLE` definitions, `AdminSK4679` (`6b313fb74e064a12de8d473a`), `UNLOCK TABLES;`, and `-- Dump completed on 2026-12-31 11:26:40`.
- **Foreign Key Enforcement:** Executed inside a single ACID transaction on `sk_keycode_dev` with `@@FOREIGN_KEY_CHECKS = 1` enabled at all times (`autocommit=False`), deleting strictly in topological child-to-parent order without truncating shared tables or bypassing FK constraints.
- **Note on Local `.env`:** `sk-keycode-python/backend/.env` remains configured to `MYSQL_DATABASE=sk_keycode_phase4_test` (untouched test DB), and legacy Node.js files/config were not modified.

---

## 2. Actual Deleted & Preserved Row Counts (`sk_keycode_dev`)

A total of **180 rows** were removed across dependent user, admission, enquiry, notification, chat, coursework, session, and activity tables:

| Table | Before Cleanup | Deleted | After Cleanup (Remaining) | Notes |
| --- | ---: | ---: | ---: | --- |
| `users` | 8 | **7** | **1** | Only `AdminSK4679` (`6b313fb74e064a12de8d473a`) remains |
| `student_profiles` | 8 | **7** | **1** | Preserved profile linked to `AdminSK4679` |
| `portfolios` | 8 | **7** | **1** | Preserved portfolio linked to `AdminSK4679` |
| `portfolio_skills` | 17 | **13** | **4** | Preserved `AdminSK4679` portfolio skills only |
| `portfolio_languages` | 13 | **9** | **4** | Preserved `AdminSK4679` portfolio languages only |
| `portfolio_education_details` | 4 | **4** | **0** | Student education rows removed |
| `portfolio_certificates` | 0 | 0 | 0 | — |
| `projects` | 0 | 0 | 0 | — |
| `student_progress` | 8 | **7** | **1** | Preserved progress row linked to `AdminSK4679` |
| `completed_lessons` | 0 | 0 | 0 | — |
| `progress_activities` | 0 | 0 | 0 | — |
| `solved_problems` | 0 | 0 | 0 | — |
| `submissions` | 2 | **2** | **0** | All student submissions removed |
| `code_snippets` | 1 | **1** | **0** | Student snippets removed |
| `assignments` | 101 | **1** | **100** | Removed custom non-challenge (`is_coding_challenge=0`); preserved all **100** coding challenges |
| `admissions` | 11 | **11** | **0** | All admission applications removed |
| `enquiries` | 1 | **1** | **0** | Removed after `enquiry_status_history` |
| `enquiry_status_history` | 1 | **1** | **0** | Removed child status history |
| `contact_messages` | 1 | **1** | **0** | Removed contact ticket |
| `notifications` | 6 | **6** | **0** | All student/test notifications removed |
| `notification_reads` | 3 | **3** | **0** | Read receipts removed before notifications |
| `chat_sessions` | 17 | **17** | **0** | AI Tutor chat sessions removed |
| `chat_messages` | 66 | **66** | **0** | Removed child messages before chat sessions |
| `sessions` | 5 | **4** | **1** | Student sessions revoked/removed; `AdminSK4679` session kept |
| `password_reset_tokens` | 0 | 0 | 0 | — |
| `signup_verifications` | 0 | 0 | 0 | — |
| `admin_activities` | 12 | **12** | **0** | Pre-cleanup user/test logs removed |
| **`courses`** | 4 | **0** | **4** | **Preserved** curriculum table |
| **`course_batch_timings`** | 13 | **0** | **13** | **Preserved** curriculum table |
| **`subjects`** | 20 | **0** | **20** | **Preserved** curriculum table |
| **`lessons`** | 397 | **0** | **397** | **Preserved** curriculum table |
| **`_schema_migrations`** | 1 | **0** | **1** | **Preserved** migration metadata |
| **Total Deleted** | — | **180** | — | Verified 0 FK errors (`FOREIGN_KEY_CHECKS=1`) |

---

## 3. Untouched Database Proof (`sk_keycode_phase4_test`)

Verified exact table counts in `sk_keycode_phase4_test` before and after cleanup remained identical:
- `users`: `9` (including `AdminSK4679` + 8 students)
- `admissions`: `11`, `enquiries`: `1`, `contact_messages`: `1`, `notifications`: `7`, `chat_sessions`: `20`, `chat_messages`: `88`, `admin_activities`: `19`, `courses`: `4`, `course_batch_timings`: `13`, `subjects`: `20`, `lessons`: `397`, `assignments`: `101`, `_schema_migrations`: `1`.

---

## 4. Post-Cleanup Functional & Security Verification (`sk_keycode_dev`)

Executed against the cleaned `sk_keycode_dev` schema via Flask test client (`verify_post_cleanup_sk_keycode_dev.py` and `final_db_snapshot.py`):

1. **Single Admin Preserved & Verified:**
   - `users` contains **1** row (`AdminSK4679`, `6b313fb74e064a12de8d473a`, `skclassess1@gmail.com`, `role='ADMIN'`, `status='ACTIVE'`).
2. **`AdminSK4679` Login & Role Separation:**
   - Original stored `password_hash` matched environment credential cleanly (never modified or exposed).
   - `POST /api/auth/login` (`loginType="ADMIN"`) returned **HTTP 200** for both `"AdminSK4679"` and `"skclassess1@gmail.com"`.
   - `POST /api/auth/login` (`loginType="STUDENT"`) with `"AdminSK4679"` returned **HTTP 403** (`"Please use the Admin Login option to sign in as administrator."`).
3. **Admin Dashboard & Preserved Curriculum APIs:**
   - `GET /api/auth/admin/dashboard` -> **HTTP 200** (`activeStudents: 0`, `totalRegistrations: 0`, `totalJoinUs: 0`, `totalEnquiries: 0`).
   - `GET /api/notes/courses` (`4` courses), `GET /api/notes/subjects` (`20` subjects), `GET /api/practice/problems` (`100` coding challenges) all returned **HTTP 200** cleanly.
4. **New Student Registration & Admin Email OTP Workflows:**
   - Using an ephemeral test user (`phase5.verify.clean@example.com`, mailer captured in-memory via test mock without sending external email):
     - `POST /api/auth/register/send-otp` + `POST /api/auth/register/verify-otp` -> **HTTP 201** (`studentId: S001`, `role: STUDENT`).
     - `POST /api/auth/login` (`loginType="STUDENT"`) -> **HTTP 200** (`role: STUDENT`).
     - `POST /api/auth/admin/users/<id>/role/request-otp` + `verify-otp` (`GRANT_ADMIN`) -> **HTTP 200** (`role: ADMIN`).
     - `POST /api/auth/admin/users/<id>/role/request-otp` + `verify-otp` (`REVOKE_ADMIN`) -> **HTTP 200** (`role: STUDENT`).
   - Ephemeral verification user and its temporary audit/session rows were cleaned up afterwards; final post-test DB check confirmed **`users = 1` (`AdminSK4679` only)** and zero leftover student rows in `sk_keycode_dev`.

---

## 5. Remaining Boundaries & Pending Gate

- **Original Node.js Backup (`D:\SK SuccessCode\sk-keycode\` legacy files):** Preserved intact (not deleted or modified).
- **GoDaddy Hosting / DNS / Production Deployment / Phase 6:** Not touched or started.
