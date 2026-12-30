-- SK KeyCode Initial Relational Schema (MySQL 8.0 / InnoDB / utf8mb4)
-- 31 normalized application tables covering all 20 MongoDB collections & embedded sub-arrays.

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) NOT NULL,
  legacy_id VARCHAR(64) NULL,
  student_id VARCHAR(64) NOT NULL,
  registration_id VARCHAR(64) NULL,
  official_student_id VARCHAR(64) NULL,
  admin_user_id VARCHAR(64) NULL,
  first_name VARCHAR(120) NULL,
  middle_name VARCHAR(120) NULL,
  last_name VARCHAR(120) NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  auth_provider ENUM('local', 'google', 'both') NOT NULL DEFAULT 'local',
  has_password TINYINT(1) NOT NULL DEFAULT 1,
  role ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
  is_self_registered TINYINT(1) NOT NULL DEFAULT 0,
  is_official_student TINYINT(1) NOT NULL DEFAULT 0,
  official_registered_at DATETIME(3) NULL,
  status ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  last_login_at DATETIME(3) NULL,
  password_changed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_student_id (student_id),
  UNIQUE KEY uq_users_registration_id (registration_id),
  UNIQUE KEY uq_users_official_student_id (official_student_id),
  UNIQUE KEY uq_users_admin_user_id (admin_user_id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_legacy_id (legacy_id),
  KEY idx_users_role_official_created (role, is_official_student, created_at),
  KEY idx_users_self_reg_created (role, is_self_registered, is_official_student, created_at),
  KEY idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. student_profiles (1:1 users)
CREATE TABLE IF NOT EXISTS student_profiles (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  registration_id VARCHAR(64) NULL,
  official_student_id VARCHAR(64) NULL,
  application_id VARCHAR(64) NULL,
  first_name VARCHAR(120) NULL,
  middle_name VARCHAR(120) NULL,
  last_name VARCHAR(120) NULL,
  full_name VARCHAR(255) NOT NULL,
  father_name VARCHAR(255) NULL,
  mother_name VARCHAR(255) NULL,
  dob VARCHAR(40) NULL,
  gender VARCHAR(40) NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NULL,
  whatsapp VARCHAR(40) NULL,
  address TEXT NULL,
  city VARCHAR(120) NULL,
  state VARCHAR(120) NULL,
  pincode VARCHAR(32) NULL,
  course VARCHAR(160) NULL,
  batch_timing VARCHAR(80) NULL,
  education VARCHAR(255) NULL,
  source VARCHAR(160) NULL,
  admission_message TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_profiles_user_id (user_id),
  UNIQUE KEY uq_profiles_student_id (student_id),
  KEY idx_profiles_registration_id (registration_id),
  KEY idx_profiles_official_student_id (official_student_id),
  KEY idx_profiles_application_id (application_id),
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. portfolios (1:1 users)
CREATE TABLE IF NOT EXISTS portfolios (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  student_id VARCHAR(64) NOT NULL,
  student_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  profile_photo MEDIUMTEXT NULL,
  contact_phone VARCHAR(40) NOT NULL DEFAULT '',
  contact_whatsapp VARCHAR(40) NOT NULL DEFAULT '',
  contact_city VARCHAR(120) NOT NULL DEFAULT '',
  contact_state VARCHAR(120) NOT NULL DEFAULT '',
  github_url VARCHAR(500) NOT NULL DEFAULT '',
  linkedin_url VARCHAR(500) NOT NULL DEFAULT '',
  website_url VARCHAR(500) NOT NULL DEFAULT '',
  headline VARCHAR(255) NOT NULL DEFAULT '',
  portfolio_description TEXT NULL,
  is_public TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_portfolios_user_id (user_id),
  UNIQUE KEY uq_portfolios_student_id (student_id),
  CONSTRAINT fk_portfolios_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. portfolio_skills (1:N portfolios)
CREATE TABLE IF NOT EXISTS portfolio_skills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  portfolio_id VARCHAR(36) NOT NULL,
  skill_name VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_portfolio_skill (portfolio_id, skill_name),
  KEY idx_portfolio_skills_order (portfolio_id, sort_order),
  CONSTRAINT fk_portfolio_skills_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. portfolio_languages (1:N portfolios)
CREATE TABLE IF NOT EXISTS portfolio_languages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  portfolio_id VARCHAR(36) NOT NULL,
  language_name VARCHAR(120) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_portfolio_language (portfolio_id, language_name),
  KEY idx_portfolio_langs_order (portfolio_id, sort_order),
  CONSTRAINT fk_portfolio_langs_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. portfolio_certificates (1:N portfolios)
CREATE TABLE IF NOT EXISTS portfolio_certificates (
  id VARCHAR(36) NOT NULL,
  portfolio_id VARCHAR(36) NOT NULL,
  certificate_uuid VARCHAR(120) NOT NULL DEFAULT '',
  title VARCHAR(255) NOT NULL,
  issuer VARCHAR(255) NOT NULL DEFAULT 'SK Classes',
  course_name VARCHAR(255) NOT NULL DEFAULT '',
  teacher_name VARCHAR(255) NOT NULL DEFAULT 'Sahil Khan',
  issue_date VARCHAR(80) NOT NULL DEFAULT '',
  solved_count INT NOT NULL DEFAULT 0,
  credential_url VARCHAR(500) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_cert_portfolio_order (portfolio_id, sort_order),
  KEY idx_cert_uuid (certificate_uuid),
  CONSTRAINT fk_portfolio_certs_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. portfolio_education_details (1:N portfolios)
CREATE TABLE IF NOT EXISTS portfolio_education_details (
  id VARCHAR(36) NOT NULL,
  portfolio_id VARCHAR(36) NOT NULL,
  degree VARCHAR(255) NOT NULL,
  institution VARCHAR(255) NOT NULL DEFAULT '',
  year VARCHAR(60) NOT NULL DEFAULT '',
  grade VARCHAR(80) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_edu_portfolio_order (portfolio_id, sort_order),
  CONSTRAINT fk_portfolio_edu_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. projects (1:N users & portfolios)
CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(36) NOT NULL,
  legacy_id VARCHAR(64) NULL,
  user_id VARCHAR(36) NOT NULL,
  portfolio_id VARCHAR(36) NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  tech_stack VARCHAR(500) NOT NULL,
  repo_url VARCHAR(500) NULL,
  live_url VARCHAR(500) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_projects_legacy_id (legacy_id),
  KEY idx_projects_user_created (user_id, created_at),
  KEY idx_projects_portfolio (portfolio_id),
  CONSTRAINT fk_projects_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_projects_portfolio FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. courses
CREATE TABLE IF NOT EXISTS courses (
  id VARCHAR(36) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(120) NOT NULL DEFAULT 'Full Stack',
  description TEXT NULL,
  level VARCHAR(120) NOT NULL DEFAULT 'Beginner to Pro',
  duration VARCHAR(120) NOT NULL DEFAULT '12 Weeks',
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_courses_slug (slug),
  KEY idx_courses_order (sort_order, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. course_batch_timings (1:N courses)
CREATE TABLE IF NOT EXISTS course_batch_timings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id VARCHAR(36) NOT NULL,
  batch_timing VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_course_batch (course_id, batch_timing),
  KEY idx_course_batches_order (course_id, sort_order),
  CONSTRAINT fk_course_batches_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. subjects (1:N courses nullable)
CREATE TABLE IF NOT EXISTS subjects (
  id VARCHAR(36) NOT NULL,
  legacy_id VARCHAR(64) NULL,
  course_id VARCHAR(36) NULL,
  slug VARCHAR(191) NOT NULL,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(120) NOT NULL DEFAULT 'Languages',
  description TEXT NULL,
  icon VARCHAR(80) NOT NULL DEFAULT 'Code2',
  color VARCHAR(40) NOT NULL DEFAULT '#6366f1',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subjects_slug (slug),
  KEY idx_subjects_legacy_id (legacy_id),
  KEY idx_subjects_course_id (course_id),
  KEY idx_subjects_category (category),
  KEY idx_subjects_order (sort_order, created_at),
  CONSTRAINT fk_subjects_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. lessons (1:N subjects cascade, courses nullable)
CREATE TABLE IF NOT EXISTS lessons (
  id VARCHAR(36) NOT NULL,
  legacy_id VARCHAR(64) NULL,
  course_id VARCHAR(36) NULL,
  subject_id VARCHAR(36) NOT NULL,
  subject_slug VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  title VARCHAR(255) NOT NULL,
  difficulty VARCHAR(80) NOT NULL DEFAULT 'Beginner',
  read_time VARCHAR(80) NOT NULL DEFAULT '10 min read',
  summary TEXT NULL,
  content_markdown MEDIUMTEXT NOT NULL,
  code_example MEDIUMTEXT NULL,
  language VARCHAR(80) NOT NULL DEFAULT 'javascript',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_lessons_subject_slug (subject_id, slug),
  KEY idx_lessons_legacy_id (legacy_id),
  KEY idx_lessons_course_id (course_id),
  KEY idx_lessons_subject_order (subject_id, sort_order),
  KEY idx_lessons_subject_slug (subject_slug),
  CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_lessons_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. assignments (1:N courses, subjects, users nullable)
CREATE TABLE IF NOT EXISTS assignments (
  id VARCHAR(36) NOT NULL,
  legacy_id VARCHAR(64) NULL,
  course_id VARCHAR(36) NULL,
  subject_id VARCHAR(36) NULL,
  slug VARCHAR(191) NOT NULL,
  title VARCHAR(255) NOT NULL,
  difficulty VARCHAR(80) NOT NULL DEFAULT 'Medium',
  category VARCHAR(120) NOT NULL DEFAULT 'Arrays',
  description TEXT NOT NULL,
  instructions MEDIUMTEXT NULL,
  examples_json MEDIUMTEXT NULL,
  constraints_text TEXT NULL,
  starter_code_json MEDIUMTEXT NULL,
  test_cases_json MEDIUMTEXT NULL,
  function_name VARCHAR(120) NOT NULL DEFAULT 'solve',
  hints TEXT NULL,
  due_date DATETIME(3) NULL,
  max_marks INT NOT NULL DEFAULT 100,
  is_coding_challenge TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_by VARCHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_assignments_slug (slug),
  KEY idx_assignments_legacy_id (legacy_id),
  KEY idx_assignments_course_id (course_id),
  KEY idx_assignments_subject_id (subject_id),
  KEY idx_assignments_difficulty (difficulty),
  KEY idx_assignments_category (category),
  KEY idx_assignments_challenge_order (is_coding_challenge, sort_order, created_at),
  KEY idx_assignments_created_by (created_by),
  CONSTRAINT fk_assignments_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_assignments_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_assignments_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. submissions (M:N users <-> assignments)
CREATE TABLE IF NOT EXISTS submissions (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  assignment_id VARCHAR(36) NOT NULL,
  problem_slug VARCHAR(191) NULL,
  language VARCHAR(60) NOT NULL DEFAULT 'javascript',
  code MEDIUMTEXT NULL,
  notes TEXT NULL,
  attachment_url VARCHAR(500) NOT NULL DEFAULT '',
  status VARCHAR(60) NOT NULL DEFAULT 'SUBMITTED',
  passed_count INT NOT NULL DEFAULT 0,
  total_count INT NOT NULL DEFAULT 0,
  runtime_ms INT NOT NULL DEFAULT 0,
  score DECIMAL(10, 2) NULL,
  feedback TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_submissions_user_created (user_id, created_at),
  KEY idx_submissions_assignment (assignment_id),
  KEY idx_submissions_problem_slug (problem_slug),
  KEY idx_submissions_user_slug_status (user_id, problem_slug, status),
  CONSTRAINT fk_submissions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_submissions_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. student_progress (1:1 users)
CREATE TABLE IF NOT EXISTS student_progress (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  streak_days INT NOT NULL DEFAULT 1,
  last_active_date VARCHAR(20) NOT NULL,
  total_solved INT NOT NULL DEFAULT 0,
  total_notes_read INT NOT NULL DEFAULT 0,
  xp INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_progress_user_id (user_id),
  KEY idx_progress_xp (xp),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. completed_lessons (M:N users <-> lessons nullable)
CREATE TABLE IF NOT EXISTS completed_lessons (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  subject_slug VARCHAR(191) NOT NULL,
  topic_slug VARCHAR(191) NOT NULL,
  lesson_id VARCHAR(36) NULL,
  completed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_completed_lesson (user_id, subject_slug, topic_slug),
  KEY idx_completed_lesson_id (lesson_id),
  CONSTRAINT fk_completed_lessons_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_completed_lessons_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. solved_problems (1:N users)
CREATE TABLE IF NOT EXISTS solved_problems (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  problem_slug VARCHAR(191) NOT NULL,
  difficulty VARCHAR(80) NOT NULL DEFAULT 'Medium',
  solved_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_solved_problem (user_id, problem_slug),
  CONSTRAINT fk_solved_problems_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. progress_activities (1:N users)
CREATE TABLE IF NOT EXISTS progress_activities (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  type VARCHAR(80) NOT NULL,
  title VARCHAR(255) NOT NULL,
  xp_earned INT NOT NULL DEFAULT 10,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_progress_act_user_created (user_id, created_at),
  CONSTRAINT fk_progress_activities_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. code_snippets (1:N users)
CREATE TABLE IF NOT EXISTS code_snippets (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  language VARCHAR(60) NOT NULL,
  code MEDIUMTEXT NOT NULL,
  stdin MEDIUMTEXT NULL,
  output MEDIUMTEXT NULL,
  execution_time_ms INT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_snippets_user_updated (user_id, updated_at),
  CONSTRAINT fk_snippets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. sessions (1:N users)
CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(36) NOT NULL,
  jti VARCHAR(128) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  user_agent VARCHAR(300) NOT NULL DEFAULT '',
  revoked_at DATETIME(3) NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_jti (jti),
  KEY idx_sessions_user (user_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. password_reset_tokens (1:N users)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id VARCHAR(36) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  otp_hash VARCHAR(128) NULL,
  purpose ENUM('STUDENT_OTP', 'ADMIN_RESET') NOT NULL DEFAULT 'STUDENT_OTP',
  attempts INT NOT NULL DEFAULT 0,
  verified_at DATETIME(3) NULL,
  user_id VARCHAR(36) NOT NULL,
  used_at DATETIME(3) NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_prt_token_hash (token_hash),
  KEY idx_prt_otp_hash (otp_hash),
  KEY idx_prt_user (user_id),
  KEY idx_prt_expires (expires_at),
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. signup_verifications
CREATE TABLE IF NOT EXISTS signup_verifications (
  id VARCHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  otp_hash VARCHAR(128) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_signup_verif_email (email),
  KEY idx_signup_verif_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. admissions (1:N users nullable)
CREATE TABLE IF NOT EXISTS admissions (
  id VARCHAR(36) NOT NULL,
  application_id VARCHAR(64) NOT NULL,
  submitted_by_user_id VARCHAR(36) NULL,
  full_name VARCHAR(255) NOT NULL,
  father_name VARCHAR(255) NOT NULL,
  mother_name VARCHAR(255) NULL,
  dob DATETIME(3) NOT NULL,
  gender VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  mobile VARCHAR(40) NOT NULL,
  whatsapp VARCHAR(40) NULL,
  address TEXT NOT NULL,
  city VARCHAR(120) NOT NULL,
  state VARCHAR(120) NOT NULL,
  pincode VARCHAR(32) NOT NULL,
  course VARCHAR(160) NOT NULL,
  batch_timing VARCHAR(80) NOT NULL,
  education VARCHAR(255) NOT NULL,
  source VARCHAR(160) NULL,
  message TEXT NULL,
  status ENUM('IN_PROCESS', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'IN_PROCESS',
  submitted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  decided_at DATETIME(3) NULL,
  decided_by VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_admissions_application_id (application_id),
  KEY idx_admissions_user (submitted_by_user_id),
  KEY idx_admissions_email (email),
  KEY idx_admissions_status_submitted (status, submitted_at),
  KEY idx_admissions_submitted (submitted_at),
  CONSTRAINT fk_admissions_user FOREIGN KEY (submitted_by_user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. contact_messages (1:N users nullable)
CREATE TABLE IF NOT EXISTS contact_messages (
  id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NULL,
  subject VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('NEW', 'RESOLVED') NOT NULL DEFAULT 'NEW',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_contact_user (user_id),
  KEY idx_contact_email_created (email, created_at),
  CONSTRAINT fk_contact_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. enquiries (optional 1:1 contact_messages)
CREATE TABLE IF NOT EXISTS enquiries (
  id VARCHAR(36) NOT NULL,
  legacy_contact_message_id VARCHAR(36) NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  subject VARCHAR(255) NOT NULL DEFAULT '',
  course VARCHAR(160) NOT NULL DEFAULT 'General Enquiry',
  message TEXT NOT NULL,
  status ENUM('PENDING', 'IN_PROGRESS', 'RESOLVED', 'NEW', 'CONTACTED', 'CONVERTED', 'CLOSED') NOT NULL DEFAULT 'PENDING',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_enquiries_legacy_contact (legacy_contact_message_id),
  KEY idx_enquiries_email (email),
  KEY idx_enquiries_status_created (status, created_at),
  KEY idx_enquiries_created (created_at),
  CONSTRAINT fk_enquiries_contact_message FOREIGN KEY (legacy_contact_message_id) REFERENCES contact_messages (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. enquiry_status_history (1:N enquiries)
CREATE TABLE IF NOT EXISTS enquiry_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  enquiry_id VARCHAR(36) NOT NULL,
  status VARCHAR(40) NOT NULL,
  changed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  changed_by VARCHAR(255) NOT NULL DEFAULT 'SYSTEM',
  note VARCHAR(500) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY idx_enq_history_enquiry (enquiry_id, changed_at),
  CONSTRAINT fk_enq_history_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. admin_activities (1:N users nullable)
CREATE TABLE IF NOT EXISTS admin_activities (
  id VARCHAR(36) NOT NULL,
  type ENUM(
    'STUDENT_REGISTERED',
    'ADMISSION_SUBMITTED',
    'ENQUIRY_SUBMITTED',
    'ENQUIRY_STATUS_CHANGED',
    'STUDENT_DETAILS_UPDATED',
    'ACCOUNT_STATUS_CHANGED',
    'ANNOUNCEMENT_PUBLISHED',
    'ADMIN_ACTION'
  ) NOT NULL,
  description VARCHAR(1000) NOT NULL,
  related_record_id VARCHAR(120) NOT NULL,
  actor_user_id VARCHAR(36) NULL,
  actor_role ENUM('STUDENT', 'ADMIN', 'SYSTEM') NOT NULL DEFAULT 'SYSTEM',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_admin_act_type (type),
  KEY idx_admin_act_related (related_record_id),
  KEY idx_admin_act_actor (actor_user_id),
  KEY idx_admin_act_created (created_at),
  CONSTRAINT fk_admin_act_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 28. chat_sessions (1:N users nullable for guests)
CREATE TABLE IF NOT EXISTS chat_sessions (
  id VARCHAR(36) NOT NULL,
  session_id VARCHAR(160) NOT NULL,
  user_id VARCHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_chat_sessions_session_id (session_id),
  KEY idx_chat_sessions_user (user_id),
  CONSTRAINT fk_chat_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 29. chat_messages (1:N chat_sessions)
CREATE TABLE IF NOT EXISTS chat_messages (
  id VARCHAR(36) NOT NULL,
  chat_session_id VARCHAR(36) NOT NULL,
  role ENUM('user', 'assistant', 'system') NOT NULL,
  content MEDIUMTEXT NOT NULL,
  page_context VARCHAR(255) NOT NULL DEFAULT '/',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_chat_messages_session (chat_session_id, created_at, sort_order),
  CONSTRAINT fk_chat_messages_session FOREIGN KEY (chat_session_id) REFERENCES chat_sessions (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 30. notifications (1:N users nullable)
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(36) NOT NULL,
  recipient_user_id VARCHAR(36) NULL,
  recipient_email VARCHAR(255) NULL,
  audience ENUM('USER', 'ALL_STUDENTS') NOT NULL DEFAULT 'USER',
  type ENUM('APPLICATION_STATUS', 'ASSIGNMENT_PUBLISHED', 'ANNOUNCEMENT') NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  priority ENUM('NORMAL', 'IMPORTANT', 'URGENT') NOT NULL DEFAULT 'NORMAL',
  metadata_json JSON NULL,
  created_by VARCHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notif_audience_created (audience, created_at),
  KEY idx_notif_user_created (recipient_user_id, created_at),
  KEY idx_notif_email_created (recipient_email, created_at),
  KEY idx_notif_type (type),
  KEY idx_notif_created_by (created_by),
  CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_user_id) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_notifications_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 31. notification_reads (M:N notifications <-> users)
CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  read_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (notification_id, user_id),
  KEY idx_notif_reads_user (user_id),
  CONSTRAINT fk_notif_reads_notification FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_notif_reads_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
