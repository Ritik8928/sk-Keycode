# SK KeyCode — GoDaddy cPanel MySQL Database Migration Guide

This guide explains how to import [`sk_keycode_full_database.sql`](./sk_keycode_full_database.sql) into a GoDaddy shared hosting (cPanel) MySQL / MariaDB database and connect the Python Flask backend (`sk-keycode-python/`).

> **Security Reminder:** Never commit `sk_keycode_full_database.sql` (contains user password hashes and email records) or any real `.env` credentials to GitHub. `.gitignore` has been configured to ignore `sk-keycode-python/deployment/mysql-migration/*.sql`.

---

## Prerequisites

- GoDaddy Linux cPanel hosting with **MySQL 5.7.9+**, **MySQL 8.0+**, or **MariaDB 10.2.7+** (InnoDB + `utf8mb4` enabled).
- Access to **cPanel -> MySQL Databases** (or **MySQL Database Wizard**) and **cPanel -> phpMyAdmin**.
- Access to **cPanel -> Setup Python App** (or File Manager / SSH to configure environment variables).

---

## Step 1: Create Database & User in GoDaddy cPanel

1. Log in to **GoDaddy cPanel** and open **MySQL Databases** (or **MySQL Database Wizard**).
2. Create a new database, for example: `cpaneluser_sk_keycode_prod`
   *(Note the exact cPanel-prefixed database name.)*
3. Create a dedicated MySQL database user with a strong password, for example: `cpaneluser_sk_admin`.
4. Under **Add User to Database**, assign `cpaneluser_sk_admin` to `cpaneluser_sk_keycode_prod` and grant **ALL PRIVILEGES** on that database.

---

## Step 2: Import `sk_keycode_full_database.sql` via phpMyAdmin

1. Open **cPanel -> phpMyAdmin**.
2. In the **left sidebar**, click your newly created empty database (`cpaneluser_sk_keycode_prod`).
   - Do **not** import from the top-level server view — `sk_keycode_full_database.sql` intentionally omits `CREATE DATABASE` and `USE` so shared hosting permissions never fail.
3. Click the **Import** tab at the top.
4. Click **Choose File** and select `sk_keycode_full_database.sql` (~1.04 MB).
5. Confirm these import settings:
   - Format: **SQL**
   - Character set of the file: **utf-8**
   - Format-specific options -> **Enable foreign key checks**: leave default (the SQL script manages `FOREIGN_KEY_CHECKS` safely per session).
6. Click **Go** (or **Import**) at the bottom.

---

## Step 3: Verify the Imported Database in phpMyAdmin

After import completes cleanly without errors:

1. Confirm **32 tables** exist inside `cpaneluser_sk_keycode_prod`:
   - `31` core application tables + `_schema_migrations`.
2. Run this quick SQL sanity query in phpMyAdmin's **SQL** tab:
   ```sql
   SELECT 'users' AS tbl, COUNT(*) AS cnt FROM users
   UNION ALL SELECT 'courses', COUNT(*) FROM courses
   UNION ALL SELECT 'course_batch_timings', COUNT(*) FROM course_batch_timings
   UNION ALL SELECT 'subjects', COUNT(*) FROM subjects
   UNION ALL SELECT 'lessons', COUNT(*) FROM lessons
   UNION ALL SELECT 'assignments', COUNT(*) FROM assignments
   UNION ALL SELECT '_schema_migrations', COUNT(*) FROM _schema_migrations;
   ```
3. Verify the exact expected counts:
   - `users`: `1` (`AdminSK4679` / `skclassess1@gmail.com`)
   - `courses`: `4`
   - `course_batch_timings`: `13`
   - `subjects`: `20`
   - `lessons`: `397`
   - `assignments`: `100`
   - `_schema_migrations`: `2`

---

## Step 4: Configure Python Flask Production Environment Variables

Use [`GODADDY_ENV_TEMPLATE.txt`](./GODADDY_ENV_TEMPLATE.txt) (or [`backend/.env.example`](../../backend/.env.example)) to configure environment variables in **cPanel -> Setup Python App** or inside a private `backend/.env` (`chmod 600`, never placed inside `public_html/`):

- Set `FLASK_ENV=production`
- Set `SESSION_SECRET` and `JWT_SECRET` (minimum 32+ random characters)
- Set `DISABLE_DEMO_SEED=true`
- Set MySQL variables:
  - `MYSQL_HOST=localhost` *(or GoDaddy's assigned MySQL hostname if MySQL runs on a separate DB host)*
  - `MYSQL_PORT=3306`
  - `MYSQL_DATABASE=cpaneluser_sk_keycode_prod`
  - `MYSQL_USER=cpaneluser_sk_admin`
  - `MYSQL_PASSWORD=<your-mysql-password>`
  - `MYSQL_SOCKET=` *(leave empty for standard TCP `localhost:3306`; only set if GoDaddy requires a socket path such as `/var/lib/mysql/mysql.sock`)*
  - `MYSQL_SSL=false` *(standard for local cPanel MySQL)*
- Set server-side API keys (`GROQ_API_KEY`, `BREVO_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=https://skclasses.in/api/auth/google/callback`).

---

## Step 5: Verify Flask Backend Connection & Post-Import Checks

Once code & environment variables are deployed (during your separate deployment step):

1. Check connectivity via CLI (inside cPanel Python virtualenv):
   ```bash
   python backend/manage.py check-db
   ```
   Expected output: `"ok": true` and `"connected": true`.
2. Restart the Python App in **cPanel -> Setup Python App**.
3. Verify health endpoints:
   - `GET https://skclasses.in/livez` -> `200 OK` (`{"status": "ok", "runtime": "flask-passenger"}`)
   - `GET https://skclasses.in/readyz` -> `200 OK` (`"ready": true`, `"database.connected": true`)
4. Test Admin login in the portal using the preserved `AdminSK4679` credentials (`Admin Login` tab), then verify Dashboard KPIs, Notes (`397` lessons across `20` subjects), and Challenges (`100`).
5. Ensure Brevo **Authorised IPs** allows your GoDaddy server's outbound IP before testing OTP/notification emails, and verify Google Cloud Console **Authorized redirect URIs** includes `https://skclasses.in/api/auth/google/callback`.
