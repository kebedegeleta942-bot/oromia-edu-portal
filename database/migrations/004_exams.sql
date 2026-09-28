-- =====================================================================
-- Migration 004: Practice / past-exam / mock-exam question bank
--
-- Adds the tables needed for the new exam-taking feature: exams,
-- per-question choices, student attempts, and per-question answers.
-- Nothing here touches your existing tables.
--
-- Run this ONLY if you already created the database from an earlier
-- version of schema.sql. If you are setting up fresh, just run the
-- current schema.sql instead — this file is not needed.
--
--   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d oromia_edu -f database/migrations/004_exams.sql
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
