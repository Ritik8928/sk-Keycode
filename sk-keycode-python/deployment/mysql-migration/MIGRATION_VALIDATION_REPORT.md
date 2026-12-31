# SK KeyCode — MySQL Migration & GoDaddy Compatibility Validation Report

## 1. Summary

| Check | Result | Details |
| :--- | :--- | :--- |
| Source database audited | **PASS** | `sk_keycode_dev` (`MySQL 8.0.46`, `InnoDB`, `utf8mb4_unicode_ci`) |
| Total tables verified & exported | **PASS** | **32 / 32** tables (`31` application tables + `_schema_migrations`) |
| Total exported records | **PASS** | **548** records (`1` transient dev `sessions` row cleanly omitted) |
| Repository ↔ schema coverage | **PASS** | All **31 / 31** application tables used across Python blueprints & repositories exist with `0` missing tables/columns |
| Schema parity (`dev` vs `phase4_test`) | **PASS** | `0` structural column/type/nullability/default differences between `sk_keycode_dev` and `sk_keycode_phase4_test` |
| GoDaddy cPanel SQL compatibility | **PASS** | No `CREATE DATABASE`, `USE`, `DEFINER`, `GTID_PURGED`, `LOCK TABLES`, `TABLESPACE`, `utf8mb4_0900_ai_ci`, triggers, views, events, or `SUPER`-only statements |
| Flask config & env validation | **PASS** | `config.py` and `db.py` load `MYSQL_*` / `MYSQL_*_PROD` / `DB_*` / `MYSQL_SOCKET` / `MYSQL_URL` dynamically with `0` hardcoded DB hosts |
| Git secret & dump safety | **PASS** | Real `.env` untouched/unexposed; `.gitignore` excludes `sk-keycode-python/deployment/mysql-migration/*.sql` |

---

## 2. Database Engine, Encoding & DDL Compatibility Checks

1. **Charset & Collation:**
   - Every table in `sk_keycode_full_database.sql` uses `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.
   - Zero `utf8mb4_0900_ai_ci` references exist (which would fail on MySQL 5.7 or MariaDB cPanel servers).
2. **Minimum Server Compatibility:**
   - `notifications.metadata_json` uses `json DEFAULT NULL` (requires **MySQL 5.7.8+**, **MySQL 8.0+**, or **MariaDB 10.2.7+**).
   - Composite `utf8mb4` unique indexes up to `1672` bytes (`uq_completed_lesson`) fit within InnoDB's `3072`-byte prefix limit (`innodb_large_prefix` / `DYNAMIC` row format, standard since **MySQL 5.7.9+** and **MariaDB 10.2.2+**).
   - Timestamps use `datetime(3) DEFAULT CURRENT_TIMESTAMP(3)` (standard since MySQL 5.6.5+ / MariaDB 5.3+).
3. **Zero Privileged Objects / Clauses:**
   - Verified `0` triggers, `0` views, `0` stored routines/functions, and `0` scheduled events (`triggers: []`, `routines: []`, `views: []`, `events: []`).
   - Verified `0` `DEFINER=`, `GRANT`, `FLUSH PRIVILEGES`, `TABLESPACE`, `GTID_PURGED`, or `SET GLOBAL` statements.
   - `SET time_zone = '+00:00'` (both in SQL dump and `db.py` `init_command`) uses a numeric offset so shared hosting MySQL works even when named timezone tables (`mysql.time_zone_name`) are empty.
4. **Linux Case-Sensitivity (`lower_case_table_names`):**
   - Local Windows MySQL runs `lower_case_table_names = 1`, whereas GoDaddy Linux cPanel MySQL typically runs `lower_case_table_names = 0`.
   - Scanned all Python files under `backend/app/` for SQL table tokens: `mixed_case_sql_table_refs: []`. Every query uses exact lowercase names matching the DDL.
5. **phpMyAdmin Upload / Packet Sizing:**
   - Export size is `1,092,059` bytes (~1.04 MB), batching `INSERT` statements to max ~47 KB per statement (`max_statement_bytes: 47051`) so phpMyAdmin imports cleanly without hitting buffer timeouts or packet ceilings.
6. **Preserved Data & Exclusions:**
   - Preserves `AdminSK4679` (`id: 6b313fb74e064a12de8d473a`, `email: skclassess1@gmail.com`, preserved `password_hash`, `student_profiles`, `portfolios`, `portfolio_skills`, `portfolio_languages`, `student_progress`), `4` courses, `13` batch timings, `20` subjects, `397` lessons, `100` coding challenges, `_schema_migrations` (`001`, `002`), and table `AUTO_INCREMENT` counters (`16`, `18`, `32`, `44`).
   - Excludes transient local auth/dev rows (`sessions`, `password_reset_tokens`, `signup_verifications`) and excludes all test data from `sk_keycode_phase4_test`.

---

## 3. Flask Backend Configuration Audit (`backend/app/config.py` & `backend/app/db.py`)

- **MySQL Variables Supported:** `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_SOCKET`, `MYSQL_SSL`, `MYSQL_SSL_REJECT_UNAUTHORIZED`, `MYSQL_SSL_CA_PATH`, `MYSQL_URL` (plus `_PROD` suffixes when `FLASK_ENV=production` and `DB_*` / `DATABASE_URL` aliases).
- **Hardcoded Localhost Audit:**
  - Zero hardcoded `localhost` or `127.0.0.1` MySQL host fallbacks exist in `config.py` or `db.py` (`resolve_mysql_config()` returns empty `host` when unset so `open_mysql_connection()` fails safely rather than silently connecting to localhost).
  - Updated [`backend/.env.example`](../../backend/.env.example) to replace legacy `MYSQL_DATABASE=db_44p9vg1vfn` and `MYSQL_HOST=127.0.0.1` with clean GoDaddy production placeholders (`MYSQL_HOST=localhost`, `MYSQL_DATABASE=your_cpanel_mysql_database`, `MYSQL_SOCKET=`, etc.).
- **No Unapproved Side Effects:** Existing local `backend/.env` and databases (`sk_keycode_dev`, `sk_keycode_phase4_test`) were neither modified nor deleted.

---

## 4. Module-to-Table Coverage Matrix

| Application Module | Python Files Verified | Required Tables (All Present) | Status |
| :--- | :--- | :--- | :--- |
| Auth, Login, OTP, Reset & Google OAuth | `auth_bp.py`, `user_repo.py`, `session_repo.py` | `users`, `sessions`, `password_reset_tokens`, `signup_verifications` | **Covered** |
| Admin Dashboard, Students & Role Security | `portal_bp.py`, `dashboard_repo.py`, `activity_repo.py` | `users`, `student_profiles`, `admissions`, `enquiries`, `admin_activities`, `signup_verifications`, `sessions` | **Covered** |
| Admissions & Enquiries / Contact | `admission_bp.py`, `contact_bp.py`, `admission_repo.py`, `contact_enquiry_repo.py` | `admissions`, `contact_messages`, `enquiries`, `enquiry_status_history` | **Covered** |
| Curriculum, Notes & Assignments | `notes_bp.py`, `curriculum_repo.py`, `submission_repo.py` | `courses`, `course_batch_timings`, `subjects`, `lessons`, `assignments`, `submissions` | **Covered** |
| Practice, CodeLab & Progress/XP | `practice_bp.py`, `editor_bp.py`, `progress_bp.py`, `progress_repo.py`, `snippet_repo.py` | `student_progress`, `completed_lessons`, `solved_problems`, `progress_activities`, `code_snippets` | **Covered** |
| Student Portfolios & Projects | `portal_bp.py`, `portfolio_repo.py` | `portfolios`, `portfolio_skills`, `portfolio_languages`, `portfolio_certificates`, `portfolio_education_details`, `projects`, `student_profiles` | **Covered** |
| AI Tutor Chatbot | `chatbot_bp.py`, `chat_repo.py` | `chat_sessions`, `chat_messages` | **Covered** |
| Notifications & Announcements | `portal_bp.py`, `notification_repo.py`, `notification_helpers.py` | `notifications`, `notification_reads`, `users` | **Covered** |

---

## 5. Remaining Pre-Deployment Items & Scope Limits

1. **Target Server Import Not Executed Yet:** Local MySQL databases (`sk_keycode_dev`, `sk_keycode_phase4_test`) were preserved untouched per instructions; actual import into GoDaddy cPanel phpMyAdmin remains for the separate deployment phase once the GoDaddy database is created.
2. **cPanel MySQL Connection Mode:** On GoDaddy shared hosting, `MYSQL_HOST=localhost` (`TCP :3306`) works in standard configurations; if Passenger restricts local TCP or uses a custom socket path, set `MYSQL_SOCKET` in cPanel environment variables.
3. **External Credentials on Production:** Verify GoDaddy server outbound IP allowlisting in Brevo and `https://skclasses.in/api/auth/google/callback` in Google Cloud Console when configuring production `.env`.
