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
