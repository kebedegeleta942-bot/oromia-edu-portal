-- =====================================================================
-- Oromia Grade 5-8 Study Portal — PostgreSQL Schema
-- Run this in pgAdmin's Query Tool (or psql) against a fresh database,
-- e.g.:  createdb oromia_edu_portal
--        psql -d oromia_edu_portal -f schema.sql
--
-- If you already ran an earlier version of this schema, do NOT re-run
-- this file — use database/migrations/001_grades_terms_free_sms.sql
-- instead, which alters your existing tables in place.
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
    id              SERIAL PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    phone           VARCHAR(30),
    password_hash   TEXT NOT NULL,
    role            VARCHAR(10) NOT NULL DEFAULT 'student' CHECK (role IN ('student','teacher','admin')),
    grade           SMALLINT CHECK (grade IN (5,6,7,8)),               -- students only
    school          VARCHAR(150),
    zone            VARCHAR(100),
    woreda          VARCHAR(100),
    guardian_name   VARCHAR(150),
    guardian_phone  VARCHAR(30),
    language_pref   VARCHAR(5) DEFAULT 'om' CHECK (language_pref IN ('om','am','en')),
    is_active       BOOLEAN DEFAULT TRUE,

    -- Teacher-only fields
    teacher_subject     VARCHAR(100),               -- matches subjects.name_en
    teacher_grade_group VARCHAR(5) CHECK (teacher_grade_group IN ('5-6','7-8')),
    id_document_path    TEXT,                        -- uploaded school ID, admin-only to view
    teacher_status       VARCHAR(10) DEFAULT 'pending' CHECK (teacher_status IN ('pending','approved','rejected')),
    teacher_review_note  TEXT,

    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
    id       SERIAL PRIMARY KEY,
    name_en  VARCHAR(100) NOT NULL,
    name_om  VARCHAR(100),
    name_am  VARCHAR(100),
    grade    SMALLINT NOT NULL CHECK (grade IN (5,6,7,8))
);

-- Admin-managed academic calendar. One semester/year plan maps to one
-- "current" term of each type at a time; approving a subscription copies
-- that term's end_date onto the subscription so a student's access always
-- lines up with the real school calendar instead of a rolling +6/+12 months.
CREATE TABLE IF NOT EXISTS academic_terms (
    id          SERIAL PRIMARY KEY,
    term_type   VARCHAR(10) NOT NULL CHECK (term_type IN ('semester','year')),
    name        VARCHAR(100) NOT NULL,   -- e.g. "Semester 1 - 2018 E.C."
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    is_current  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_date > start_date)
);

-- Only one "current" term per type (semester / year) at a time.
CREATE UNIQUE INDEX IF NOT EXISTS one_current_term_per_type
    ON academic_terms(term_type) WHERE is_current;

CREATE TABLE IF NOT EXISTS materials (
    id              SERIAL PRIMARY KEY,
    subject_id      INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    grade           SMALLINT NOT NULL CHECK (grade IN (5,6,7,8)),
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    material_type   VARCHAR(20) NOT NULL CHECK (material_type IN
                       ('reading','reference','practice_exam','past_exam','teacher_guide')),
    language        VARCHAR(5) DEFAULT 'om' CHECK (language IN ('om','am','en')),
    file_path       TEXT NOT NULL,
    -- Reading materials (textbooks) are free by default. For reference and
    -- past-exam materials, the admin can flag individual items as free so
    -- every student gets at least one full sample (with answers/explanations)
    -- per subject without paying. Practice exams are always paid content.
    is_free         BOOLEAN NOT NULL DEFAULT FALSE,
    -- Who this material is meant for: regular students, teachers (guides,
    -- teaching methods, etc.), or both.
    audience        VARCHAR(10) NOT NULL DEFAULT 'student' CHECK (audience IN ('student','teacher','both')),
    -- Optional tag to a specific semester/year, e.g. "Grade 7 English Final
    -- Exam, Semester 1" — lets the admin file submitted exams to the exact
    -- term they belong to.
    term_id         INTEGER REFERENCES academic_terms(id),
    uploaded_by     INTEGER REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Materials teachers upload for admin review before they go live in the
-- `materials` table. Kept separate so nothing a teacher submits is ever
-- visible to students until an admin has approved and filed it.
CREATE TABLE IF NOT EXISTS material_submissions (
    id              SERIAL PRIMARY KEY,
    submitted_by    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id      INTEGER NOT NULL REFERENCES subjects(id),
    grade           SMALLINT NOT NULL CHECK (grade IN (5,6,7,8)),
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    material_type   VARCHAR(20) NOT NULL CHECK (material_type IN
                       ('reading','reference','practice_exam','past_exam','teacher_guide')),
    language        VARCHAR(5) DEFAULT 'om' CHECK (language IN ('om','am','en')),
    file_path       TEXT NOT NULL,
    term_id         INTEGER REFERENCES academic_terms(id),
    status          VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    admin_note      TEXT,
    created_material_id INTEGER REFERENCES materials(id),
    reviewed_by     INTEGER REFERENCES users(id),
    reviewed_at     TIMESTAMPTZ,
    submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id                  SERIAL PRIMARY KEY,
    user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_type           VARCHAR(10) NOT NULL CHECK (plan_type IN ('semester','year')),
    term_id             INTEGER REFERENCES academic_terms(id),
    amount              NUMERIC(10,2),
    payment_proof_path  TEXT,
    status              VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
    start_date          DATE,
    end_date            DATE,
    admin_note          TEXT,
    reviewed_by         INTEGER REFERENCES users(id),
    reviewed_at         TIMESTAMPTZ,
    submitted_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS progress (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    material_id  INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    status       VARCHAR(15) DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed')),
    score        NUMERIC(5,2),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, material_id)
);

CREATE TABLE IF NOT EXISTS settings (
    key    VARCHAR(100) PRIMARY KEY,
    value  TEXT
);

CREATE TABLE IF NOT EXISTS ai_chat_logs (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message     TEXT NOT NULL,
    response    TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
    id          SERIAL PRIMARY KEY,
    actor_id    INTEGER REFERENCES users(id),
    action      VARCHAR(100) NOT NULL,
    details     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every SMS the system attempts to send, for troubleshooting delivery
-- issues from the admin side (e.g. wrong provider credentials).
CREATE TABLE IF NOT EXISTS sms_log (
    id          SERIAL PRIMARY KEY,
    to_phone    VARCHAR(30) NOT NULL,
    message     TEXT NOT NULL,
    status      VARCHAR(20) NOT NULL,   -- 'sent', 'failed', 'not_configured'
    provider_response TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_materials_subject ON materials(subject_id);
CREATE INDEX IF NOT EXISTS idx_materials_grade ON materials(grade);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress(user_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON material_submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_teacher ON material_submissions(submitted_by);
CREATE INDEX IF NOT EXISTS idx_users_teacher_status ON users(teacher_status) WHERE role = 'teacher';


-- =====================================================================
-- Seed data — run AFTER schema.sql
-- The default admin password is 'ChangeMe123!' — CHANGE IT immediately
-- after first login (hash below was generated with bcrypt, 10 rounds).
-- =====================================================================

-- Default settings (editable later from the Admin > Settings page)
INSERT INTO settings (key, value) VALUES
    ('semester_price', '300'),
    ('year_price', '550'),
    ('currency', 'ETB'),
    ('payment_instructions_en', 'Transfer to CBE account 1000XXXXXXXX (Oromia Edu Portal) or TeleBirr merchant code XXXXX, then upload your receipt/screenshot.'),
    ('payment_instructions_om', 'Herrega CBE 1000XXXXXXXX (Oromia Edu Portal) irratti galchi ykn koodii daldala TeleBirr XXXXX fayyadamiitii, ergasii ragaa kaffaltii ol-galchi.'),
    ('payment_instructions_am', 'ወደ CBE አካውንት 1000XXXXXXXX (Oromia Edu Portal) ወይም የቴሌብር መርቻንት ኮድ XXXXX ያስተላልፉ፣ ከዚያም ደረሰኝ ያስገቡ።'),
    -- Phone number (with country code, e.g. +2519XXXXXXXX) that gets a text
    -- every time a student submits a payment for review. Set this from the
    -- Admin > Settings page.
    ('admin_alert_phone', ''),
    -- Name used inside that alert text, e.g. "Dear Ato Kebede, new payment
    -- is waiting for your review...". Set this from Admin > Settings too.
    ('admin_alert_name', 'Admin')
ON CONFLICT (key) DO NOTHING;

-- Starter academic calendar — EDIT these dates from Admin > Terms before
-- students start subscribing. Only one term per type can be "current"
-- at a time; approvals use whichever term is marked current.
INSERT INTO academic_terms (term_type, name, start_date, end_date, is_current)
SELECT 'semester', 'Semester 1', CURRENT_DATE, CURRENT_DATE + INTERVAL '4 months', TRUE
WHERE NOT EXISTS (SELECT 1 FROM academic_terms WHERE term_type = 'semester');

INSERT INTO academic_terms (term_type, name, start_date, end_date, is_current)
SELECT 'year', 'Academic Year', CURRENT_DATE, CURRENT_DATE + INTERVAL '10 months', TRUE
WHERE NOT EXISTS (SELECT 1 FROM academic_terms WHERE term_type = 'year');

-- Default admin account: DO NOT insert a hand-written password hash here.
-- After you run `npm install` in /backend (see README), create the first
-- admin account with:
--
--     cd backend && npm run create-admin
--
-- That script prompts for an email and password, hashes it correctly with
-- bcrypt, and inserts the row for you. This avoids ever shipping a fake or
-- broken password hash in source control.

-- Default subjects for Grade 5, 6, 7 & 8
INSERT INTO subjects (name_en, name_om, name_am, grade) VALUES
    ('Mathematics', 'Herrega', 'ሂሳብ', 5),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 5),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 5),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 5),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 5),
    ('Mathematics', 'Herrega', 'ሂሳብ', 6),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 6),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 6),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 6),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 6),
    ('Mathematics', 'Herrega', 'ሂሳብ', 7),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 7),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 7),
    ('General Science', 'Saayinsii Waliigalaa', 'አጠቃላይ ሳይንስ', 7),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 7),
    ('Mathematics', 'Herrega', 'ሂሳብ', 8),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 8),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 8),
    ('General Science', 'Saayinsii Waliigalaa', 'አጠቃላይ ሳይንስ', 8),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 8);
ALTER TABLE users 
  ADD COLUMN IF NOT EXISTS teacher_subject VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_grade_group VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_status VARCHAR(50) DEFAULT 'pending';

  CREATE TABLE IF NOT EXISTS material_submissions (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  file_url TEXT,
  teacher_id INT REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(100),
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users 
  ADD COLUMN IF NOT EXISTS teacher_review_note TEXT,
  ADD COLUMN IF NOT EXISTS teacher_subject VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_grade_group VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_status VARCHAR(50) DEFAULT 'pending';
  -- Drop the existing restricted constraint
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_grade_check;

-- Add an expanded constraint (e.g., Grades 1 through 12, or NULL for teachers)
ALTER TABLE users 
  ADD CONSTRAINT users_grade_check 
  CHECK (grade IS NULL OR (grade >= 1 AND grade <= 12));


  -- =====================================================================
-- Migration 001: Grade 5-6 support, academic terms calendar,
--                free/unlocked content flag, SMS delivery log.
--
-- Run this ONLY if you already created the database from an earlier
-- version of schema.sql. If you are setting up fresh, just run the
-- current schema.sql instead — this file is not needed.
--
--   psql -d oromia_edu_portal -f database/migrations/001_grades_terms_free_sms.sql
-- =====================================================================

-- 1. Allow grades 5 and 6 alongside 7 and 8
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_grade_check;
ALTER TABLE users ADD CONSTRAINT users_grade_check CHECK (grade IN (5,6,7,8));

ALTER TABLE subjects DROP CONSTRAINT IF EXISTS subjects_grade_check;
ALTER TABLE subjects ADD CONSTRAINT subjects_grade_check CHECK (grade IN (5,6,7,8));

ALTER TABLE materials DROP CONSTRAINT IF EXISTS materials_grade_check;
ALTER TABLE materials ADD CONSTRAINT materials_grade_check CHECK (grade IN (5,6,7,8));

-- 2. Free/unlocked content flag on materials
ALTER TABLE materials ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT FALSE;

-- Reading materials were always meant to be free — backfill existing rows.
UPDATE materials SET is_free = TRUE WHERE material_type = 'reading';

-- 3. Academic terms (admin-managed semester/year calendar)
CREATE TABLE IF NOT EXISTS academic_terms (
    id          SERIAL PRIMARY KEY,
    term_type   VARCHAR(10) NOT NULL CHECK (term_type IN ('semester','year')),
    name        VARCHAR(100) NOT NULL,
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    is_current  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_date > start_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS one_current_term_per_type
    ON academic_terms(term_type) WHERE is_current;

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS term_id INTEGER REFERENCES academic_terms(id);

-- 4. SMS delivery log
CREATE TABLE IF NOT EXISTS sms_log (
    id          SERIAL PRIMARY KEY,
    to_phone    VARCHAR(30) NOT NULL,
    message     TEXT NOT NULL,
    status      VARCHAR(20) NOT NULL,
    provider_response TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. New setting for where admin approval alerts get texted
INSERT INTO settings (key, value) VALUES ('admin_alert_phone', '')
ON CONFLICT (key) DO NOTHING;

-- 5b. Admin display name used inside that alert text
INSERT INTO settings (key, value) VALUES ('admin_alert_name', 'Admin')
ON CONFLICT (key) DO NOTHING;

-- 6. Seed Grade 5 & 6 subjects (only if they don't already exist)
INSERT INTO subjects (name_en, name_om, name_am, grade)
SELECT * FROM (VALUES
    ('Mathematics', 'Herrega', 'ሂሳብ', 5::smallint),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 5::smallint),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 5::smallint),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 5::smallint),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 5::smallint),
    ('Mathematics', 'Herrega', 'ሂሳብ', 6::smallint),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 6::smallint),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 6::smallint),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 6::smallint),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 6::smallint)
) AS v(name_en, name_om, name_am, grade)
WHERE NOT EXISTS (
    SELECT 1 FROM subjects s WHERE s.name_en = v.name_en AND s.grade = v.grade
);


-- =====================================================================
-- Migration 002: Teacher portal
--   - teachers can register (subject + grade group, ID document, admin approval)
--   - teacher-submitted materials go through admin review before publishing
--   - materials gain an audience (student/teacher/both) and optional term tag
--
-- Run this ONLY if you already created the database from an earlier
-- version of schema.sql (i.e. you already ran migration 001 or the
-- original schema). If you are setting up fresh, just run schema.sql.
--
--   psql -d oromia_edu_portal -f database/migrations/002_teacher_portal.sql
-- =====================================================================

-- 1. Allow 'teacher' as a role
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student','teacher','admin'));

-- 2. Teacher-only profile fields
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_subject VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_grade_group VARCHAR(5);
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_teacher_grade_group_check;
ALTER TABLE users ADD CONSTRAINT users_teacher_grade_group_check CHECK (teacher_grade_group IN ('5-6','7-8'));

ALTER TABLE users ADD COLUMN IF NOT EXISTS id_document_path TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_status VARCHAR(10) DEFAULT 'pending';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_teacher_status_check;
ALTER TABLE users ADD CONSTRAINT users_teacher_status_check CHECK (teacher_status IN ('pending','approved','rejected'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_review_note TEXT;

-- 3. Materials: audience + optional term tag
ALTER TABLE materials ADD COLUMN IF NOT EXISTS audience VARCHAR(10) NOT NULL DEFAULT 'student';
ALTER TABLE materials DROP CONSTRAINT IF EXISTS materials_audience_check;
ALTER TABLE materials ADD CONSTRAINT materials_audience_check CHECK (audience IN ('student','teacher','both'));

ALTER TABLE materials ADD COLUMN IF NOT EXISTS term_id INTEGER REFERENCES academic_terms(id);

-- Allow 'teacher_guide' as a material type
ALTER TABLE materials DROP CONSTRAINT IF EXISTS materials_material_type_check;
ALTER TABLE materials ADD CONSTRAINT materials_material_type_check
    CHECK (material_type IN ('reading','reference','practice_exam','past_exam','teacher_guide'));

ALTER TABLE material_submissions DROP CONSTRAINT IF EXISTS material_submissions_material_type_check;
-- (created below if table is new; guarded so re-running this file is safe)

-- 4. Teacher material submissions (pending admin review)
CREATE TABLE IF NOT EXISTS material_submissions (
    id              SERIAL PRIMARY KEY,
    submitted_by    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id      INTEGER NOT NULL REFERENCES subjects(id),
    grade           SMALLINT NOT NULL CHECK (grade IN (5,6,7,8)),
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    material_type   VARCHAR(20) NOT NULL CHECK (material_type IN
                       ('reading','reference','practice_exam','past_exam','teacher_guide')),
    language        VARCHAR(5) DEFAULT 'om' CHECK (language IN ('om','am','en')),
    file_path       TEXT NOT NULL,
    term_id         INTEGER REFERENCES academic_terms(id),
    status          VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    admin_note      TEXT,
    created_material_id INTEGER REFERENCES materials(id),
    reviewed_by     INTEGER REFERENCES users(id),
    reviewed_at     TIMESTAMPTZ,
    submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_submissions_status ON material_submissions(status);
CREATE INDEX IF NOT EXISTS idx_submissions_teacher ON material_submissions(submitted_by);
CREATE INDEX IF NOT EXISTS idx_users_teacher_status ON users(teacher_status) WHERE role = 'teacher';
-- Check which table holds materials (usually 'materials' or 'study_materials')
ALTER TABLE materials ADD COLUMN IF NOT EXISTS audience VARCHAR(50) DEFAULT 'all';
-- Option A: If material_submissions references teacher_id/user_id, add submitted_by
ALTER TABLE material_submissions 
  ADD COLUMN IF NOT EXISTS submitted_by INT REFERENCES users(id) ON DELETE CASCADE;
  CREATE TABLE IF NOT EXISTS material_submissions (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  file_url TEXT,
  teacher_id INT REFERENCES users(id) ON DELETE CASCADE,
  submitted_by INT REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(100),
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE material_submissions ADD COLUMN IF NOT EXISTS submitted_by INT REFERENCES users(id);

ALTER TABLE users 
  ADD COLUMN IF NOT EXISTS id_document_path TEXT,
  ADD COLUMN IF NOT EXISTS teacher_subject VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_grade_group VARCHAR(100),
  ADD COLUMN IF NOT EXISTS teacher_status VARCHAR(50) DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS teacher_review_note TEXT;
ALTER TABLE material_submissions 
  ADD COLUMN IF NOT EXISTS subject_id INT REFERENCES subjects(id) ON DELETE SET NULL;

  -- 1. Ensure terms table exists
CREATE TABLE IF NOT EXISTS terms (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS terms (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  academic_year VARCHAR(50),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Add term_id column to materials (if missing)
ALTER TABLE materials 
  ADD COLUMN IF NOT EXISTS term_id INT REFERENCES terms(id) ON DELETE SET NULL;

-- 3. Insert a default active term (Term 1)
INSERT INTO terms (name, academic_year, is_active) 
VALUES ('Term 1', '2026', true) 
ON CONFLICT DO NOTHING;

-- =====================================================================
-- Practice / past-exam / mock-exam question bank
-- =====================================================================

CREATE TABLE IF NOT EXISTS exams (
    id           SERIAL PRIMARY KEY,
    subject_id   INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    grade        SMALLINT NOT NULL CHECK (grade IN (5,6,7,8)),
    title        VARCHAR(200) NOT NULL,
    exam_type    VARCHAR(20) NOT NULL DEFAULT 'practice' CHECK (exam_type IN ('practice','past_exam','mock')),
    year         SMALLINT,
    is_free      BOOLEAN NOT NULL DEFAULT false,
    created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_questions (
    id             SERIAL PRIMARY KEY,
    exam_id        INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    order_index    INTEGER NOT NULL DEFAULT 0,
    question_text  TEXT NOT NULL,
    explanation    TEXT,
    timer_seconds  INTEGER DEFAULT 60
);

CREATE TABLE IF NOT EXISTS exam_choices (
    id            SERIAL PRIMARY KEY,
    question_id   INTEGER NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    label         VARCHAR(1) NOT NULL CHECK (label IN ('A','B','C','D')),
    choice_text   TEXT NOT NULL,
    is_correct    BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS exam_attempts (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exam_id        INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at   TIMESTAMPTZ,
    score          NUMERIC(5,2)
);

CREATE TABLE IF NOT EXISTS exam_answers (
    id                 SERIAL PRIMARY KEY,
    attempt_id         INTEGER NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
    question_id        INTEGER NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    selected_choice_id INTEGER REFERENCES exam_choices(id) ON DELETE SET NULL,
    is_correct         BOOLEAN NOT NULL DEFAULT false,
    answered_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_questions_exam ON exam_questions(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_choices_question ON exam_choices(question_id);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_user ON exam_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_exam_answers_attempt ON exam_answers(attempt_id);

-- Insert missing terms (1, 2, 3)
INSERT INTO terms (id, name) 
VALUES 
  (1, 'Term 1'),
  (2, 'Term 2'),
  (3, 'Term 3')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- Ensure the primary key sequence is updated so auto-increment works for new terms
SELECT setval(pg_get_serial_sequence('terms', 'id'), COALESCE((SELECT MAX(id) FROM terms), 1));


-- =====================================================================
-- Migration 006: Clean reset of the exam question-bank tables
--
-- Your database picked up several different, conflicting versions of
-- an "exams" table over time (grade_level vs grade, exam_year vs year,
-- missing is_free/created_by, etc.) because CREATE TABLE IF NOT EXISTS
-- silently no-ops once a table with that name already exists — so the
-- app's queries (which expect grade, year, is_free, created_by) were
-- failing against whatever version actually won the name.
--
-- This drops the exam tables entirely and recreates them from scratch,
-- matching exactly what the backend code expects. Safe to run because
-- every exam query has been erroring from the start, so there is no
-- real exam data sitting in these tables yet.
--
-- Run this INSTEAD of 004_exams.sql and 005_exam_year.sql if you already
-- attempted either of those (or any other exams-related SQL) before.
--
--   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d oromia_edu -f database/migrations/006_exams_reset.sql
-- =====================================================================

DROP TABLE IF EXISTS exam_answers CASCADE;
DROP TABLE IF EXISTS exam_attempts CASCADE;
DROP TABLE IF EXISTS exam_choices CASCADE;
DROP TABLE IF EXISTS exam_questions CASCADE;
DROP TABLE IF EXISTS exams CASCADE;

CREATE TABLE exams (
    id           SERIAL PRIMARY KEY,
    subject_id   INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    grade        SMALLINT NOT NULL CHECK (grade IN (5,6,7,8)),
    title        VARCHAR(200) NOT NULL,
    exam_type    VARCHAR(20) NOT NULL DEFAULT 'practice' CHECK (exam_type IN ('practice','past_exam','mock')),
    year         SMALLINT,
    is_free      BOOLEAN NOT NULL DEFAULT false,
    created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE exam_questions (
    id             SERIAL PRIMARY KEY,
    exam_id        INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    order_index    INTEGER NOT NULL DEFAULT 0,
    question_text  TEXT NOT NULL,
    explanation    TEXT,
    timer_seconds  INTEGER DEFAULT 60
);

CREATE TABLE exam_choices (
    id            SERIAL PRIMARY KEY,
    question_id   INTEGER NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    label         VARCHAR(1) NOT NULL CHECK (label IN ('A','B','C','D')),
    choice_text   TEXT NOT NULL,
    is_correct    BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE exam_attempts (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exam_id        INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    started_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at   TIMESTAMPTZ,
    score          NUMERIC(5,2)
);

CREATE TABLE exam_answers (
    id                 SERIAL PRIMARY KEY,
    attempt_id         INTEGER NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
    question_id        INTEGER NOT NULL REFERENCES exam_questions(id) ON DELETE CASCADE,
    selected_choice_id INTEGER REFERENCES exam_choices(id) ON DELETE SET NULL,
    is_correct         BOOLEAN NOT NULL DEFAULT false,
    answered_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_exam_questions_exam ON exam_questions(exam_id);
CREATE INDEX idx_exam_choices_question ON exam_choices(question_id);
CREATE INDEX idx_exam_attempts_user ON exam_attempts(user_id);
CREATE INDEX idx_exam_answers_attempt ON exam_answers(attempt_id);
