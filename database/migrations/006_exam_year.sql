-- Add archive year for Model and Past Ministry Exams.
ALTER TABLE exams
  ADD COLUMN IF NOT EXISTS exam_year SMALLINT;

ALTER TABLE exams
  DROP CONSTRAINT IF EXISTS exams_exam_year_check;

ALTER TABLE exams
  ADD CONSTRAINT exams_exam_year_check
  CHECK (exam_year IS NULL OR exam_year BETWEEN 2000 AND 2100);

CREATE INDEX IF NOT EXISTS idx_exams_archive
  ON exams(exam_type, grade, exam_year, subject_id);
