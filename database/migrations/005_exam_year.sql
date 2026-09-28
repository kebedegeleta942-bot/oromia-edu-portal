-- =====================================================================
-- Migration 005: Year field on exams
--
-- Admins add past ministry exams and model exams continuously, one per
-- year (e.g. "Past Ministry Exam Grade 8 2012", "Model Exam Grade 8
-- 2013", ...). This adds a structured "year" column so exams can be
-- filtered and sorted by year instead of relying on the title text.
--
-- Run this ONLY if you already created the database from an earlier
-- version of schema.sql. If you are setting up fresh, just run the
-- current schema.sql instead — this file is not needed.
--
--   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d oromia_edu -f database/migrations/005_exam_year.sql
-- =====================================================================

ALTER TABLE exams ADD COLUMN IF NOT EXISTS year SMALLINT;
