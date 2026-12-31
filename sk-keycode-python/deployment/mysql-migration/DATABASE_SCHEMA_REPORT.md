# SK KeyCode — MySQL Database Schema & Relationship Report

- **Source Database Audited:** `sk_keycode_dev` (`MySQL 8.0.46`)
- **Storage Engine / Encoding:** `InnoDB` / `utf8mb4` / `utf8mb4_unicode_ci` across all `32` tables
- **Schema Management:** Explicit versioned SQL migrations (`database/migrations/001_initial_schema.sql` & `002_announcements_audience_and_status.sql`) tracked in `_schema_migrations`. No runtime `CREATE TABLE` calls exist in application code.
- **Total Exported Tables:** `32` (`31` application tables + `_schema_migrations`)
- **Total Exported Rows:** `548` clean records (`1` transient dev `sessions` row excluded from production dump)

---

## 1. Migration Tracking

| Table | Purpose | Key Columns & Constraints | Exported Rows |
| :--- | :--- | :--- | :---: |
| `_schema_migrations` | Applied SQL migration registry | `PK(version)`, `name`, `checksum_sha256`, `applied_at` | 2 (`001`, `002`) |

---

## 2. Authentication, Users & Profiles

| Table | Purpose | Primary & Unique Keys | Foreign Keys & Behavior | Exported Rows |
| :--- | :--- | :--- | :--- | :---: |
| `users` | Accounts, roles (`STUDENT`/`ADMIN`), credentials, statuses | `PK(id)`, `UQ(student_id)`, `UQ(email)`, `UQ(registration_id)`, `UQ(official_student_id)`, `UQ(admin_user_id)` | Root parent table | 1 (`AdminSK4679`) |
| `student_profiles` | Extended personal, guardian, course, batch & address details | `PK(id)`, `UQ(user_id)`, `UQ(student_id)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 1 |
| `sessions` | Stateful JWT session tracking & revocation (`jti`) | `PK(id)`, `UQ(jti)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 0 *(excluded dev row)* |
| `password_reset_tokens` | Student password recovery OTP & reset tokens | `PK(id)`, `UQ(token_hash)`, `IDX(otp_hash)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 0 |
| `signup_verifications` | Pre-signup OTP & admin role-change OTP verification state | `PK(id)`, `UQ(email)` | Standalone (`IDX(expires_at)`) | 0 |

---

## 3. Curriculum, Notes, Challenges & Submissions

| Table | Purpose | Primary & Unique Keys | Foreign Keys & Behavior | Exported Rows |
| :--- | :--- | :--- | :--- | :---: |
| `courses` | SK Classes course tracks | `PK(id)`, `UQ(slug)` | Parent table | 4 |
| `course_batch_timings` | Multi-value batch schedules per course (`AUTO_INCREMENT=16`) | `PK(id)`, `UQ(course_id, batch_timing)` | `FK(course_id -> courses.id)` `ON DELETE CASCADE` | 13 |
| `subjects` | 20 study topics/subjects linked optionally to courses | `PK(id)`, `UQ(slug)` | `FK(course_id -> courses.id)` `ON DELETE SET NULL` | 20 |
| `lessons` | Markdown chapters & code examples | `PK(id)`, `UQ(subject_id, slug)` | `FK(subject_id -> subjects.id)` `CASCADE`, `FK(course_id -> courses.id)` `SET NULL` | 397 |
| `assignments` | Coursework assignments & 100 coding challenges (`is_coding_challenge`) | `PK(id)`, `UQ(slug)` | `FK(course_id)`, `FK(subject_id)`, `FK(created_by -> users.id)` `SET NULL` | 100 |
| `submissions` | Student code/note submissions & graded scores | `PK(id)` | `FK(user_id -> users.id)` `CASCADE`, `FK(assignment_id -> assignments.id)` `CASCADE` | 0 |

---

## 4. Progress, XP, CodeLab Snippets & Portfolios

| Table | Purpose | Primary & Unique Keys | Foreign Keys & Behavior | Exported Rows |
| :--- | :--- | :--- | :--- | :---: |
| `student_progress` | Cumulative XP, streak days, solved/read counters | `PK(id)`, `UQ(user_id)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 1 |
| `completed_lessons` | Lesson completion records per student | `PK(id)`, `UQ(user_id, subject_slug, topic_slug)` | `FK(user_id -> users.id)` `CASCADE`, `FK(lesson_id -> lessons.id)` `SET NULL` | 0 |
| `solved_problems` | Solved coding challenge tracker per user | `PK(id)`, `UQ(user_id, problem_slug)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 0 |
| `progress_activities` | XP activity timeline events | `PK(id)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 0 |
| `code_snippets` | Saved CodeLab editor files (`code`, `stdin`, `output`) | `PK(id)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 0 |
| `portfolios` | Public/private student showcase header & bio | `PK(id)`, `UQ(user_id)`, `UQ(student_id)` | `FK(user_id -> users.id)` `ON DELETE CASCADE` | 1 |
| `portfolio_skills` | Normalized portfolio skills (`AUTO_INCREMENT=44`) | `PK(id)`, `UQ(portfolio_id, skill_name)` | `FK(portfolio_id -> portfolios.id)` `ON DELETE CASCADE` | 4 |
| `portfolio_languages` | Normalized portfolio languages (`AUTO_INCREMENT=32`) | `PK(id)`, `UQ(portfolio_id, language_name)` | `FK(portfolio_id -> portfolios.id)` `ON DELETE CASCADE` | 4 |
| `portfolio_certificates` | Certificates attached to student portfolios | `PK(id)`, `IDX(certificate_uuid)` | `FK(portfolio_id -> portfolios.id)` `ON DELETE CASCADE` | 0 |
| `portfolio_education_details` | Education history rows per portfolio | `PK(id)` | `FK(portfolio_id -> portfolios.id)` `ON DELETE CASCADE` | 0 |
| `projects` | Student showcase projects | `PK(id)` | `FK(user_id -> users.id)` `CASCADE`, `FK(portfolio_id -> portfolios.id)` `SET NULL` | 0 |

---

## 5. Admissions, Enquiries, AI Tutor, Notifications & Audit

| Table | Purpose | Primary & Unique Keys | Foreign Keys & Behavior | Exported Rows |
| :--- | :--- | :--- | :--- | :---: |
| `admissions` | Official admission applications (`IN_PROCESS`/`APPROVED`/`REJECTED`) | `PK(id)`, `UQ(application_id)` | `FK(submitted_by_user_id -> users.id)` `ON DELETE SET NULL` | 0 |
| `contact_messages` | Contact form submissions (`NEW`/`RESOLVED`) | `PK(id)` | `FK(user_id -> users.id)` `ON DELETE SET NULL` | 0 |
| `enquiries` | Enquiry tracker synced with contact/WhatsApp/Join Us flows | `PK(id)`, `UQ(legacy_contact_message_id)` | `FK(legacy_contact_message_id -> contact_messages.id)` `ON DELETE SET NULL` | 0 |
| `enquiry_status_history` | Status transition log per enquiry (`AUTO_INCREMENT=18`) | `PK(id)` | `FK(enquiry_id -> enquiries.id)` `ON DELETE CASCADE` | 0 |
| `admin_activities` | Security & admin audit trail (promotions, revocations, student updates, announcements) | `PK(id)` | `FK(actor_user_id -> users.id)` `ON DELETE SET NULL` | 0 |
| `chat_sessions` | AI Tutor sessions (`user_id` nullable for guests) | `PK(id)`, `UQ(session_id)` | `FK(user_id -> users.id)` `ON DELETE SET NULL` | 0 |
| `chat_messages` | Ordered chat messages per AI Tutor session | `PK(id)` | `FK(chat_session_id -> chat_sessions.id)` `ON DELETE CASCADE` | 0 |
| `notifications` | Targeted notices, Global/Local announcements & recommendations (`is_active`, `metadata_json`) | `PK(id)` | `FK(recipient_user_id -> users.id)` `SET NULL`, `FK(created_by -> users.id)` `SET NULL` | 0 |
| `notification_reads` | Per-user read timestamps preventing duplicate delivery | `PK(notification_id, user_id)` | `FK(notification_id)` `CASCADE`, `FK(user_id)` `CASCADE` | 0 |

---

## 6. Entity Relationship Overview

```text
courses ──< course_batch_timings
   ├──< subjects ──< lessons ──< completed_lessons
   └──< assignments ──< submissions

users ──┬── student_profiles (1:1)
        ├── portfolios (1:1) ──┬── portfolio_skills
        │                      ├── portfolio_languages
        │                      ├── portfolio_certificates
        │                      ├── portfolio_education_details
        │                      └── projects
        ├── student_progress (1:1) / solved_problems / progress_activities
        ├── code_snippets / submissions / sessions / password_reset_tokens
        ├── admissions / contact_messages ──< enquiries ──< enquiry_status_history
        ├── chat_sessions ──< chat_messages
        ├── admin_activities
        └── notifications ──< notification_reads
```
