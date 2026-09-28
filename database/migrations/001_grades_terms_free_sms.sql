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
