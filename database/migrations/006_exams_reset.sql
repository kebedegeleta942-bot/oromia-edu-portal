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
