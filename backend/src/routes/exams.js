const express = require("express");
const { query } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getSubscriptionStatus } = require("../utils/subscriptionStatus");

const router = express.Router();

// GET /api/exams — list exams for the student's (or queried) subject/grade.
// Same lock pattern as materials: unlocked if the exam is free OR the
// student has an active subscription.
router.get("/exams", requireAuth, async (req, res) => {
  try {
    const { subject_id, grade, exam_type, year } = req.query;
    const conditions = [];
    const params = [];

    if (req.user.role === "student") {
      // Regular practice exams stay grade-exact (a Grade 6 student only
      // sees Grade 6 practice quizzes). Model exams and past ministry
      // exams are shared across the whole grade band instead — a Grade 6
      // exam is the one both Grade 5 and Grade 6 students prepare with,
      // and a Grade 8 exam is shared by Grade 7 and Grade 8 students —
      // because that's how the real ministry exams work (taken at the
      // end of the band, not once per grade).
      const studentGrade = req.user.grade;
      const bandGrade = [5, 6].includes(studentGrade) ? 6 : 8;
      params.push(studentGrade, bandGrade);
      conditions.push(
        `((e.exam_type = 'practice' AND e.grade = $${params.length - 1}) OR (e.exam_type IN ('mock','past_exam') AND e.grade = $${params.length}))`
      );
    } else if (grade) {
      params.push(grade);
      conditions.push(`e.grade = $${params.length}`);
    }
    if (subject_id) {
      params.push(subject_id);
      conditions.push(`e.subject_id = $${params.length}`);
    }
    if (exam_type) {
      params.push(exam_type);
      conditions.push(`e.exam_type = $${params.length}`);
    }
    if (year) {
      params.push(year);
      conditions.push(`e.year = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await query(
      `SELECT e.id, e.title, e.exam_type, e.is_free, e.grade, e.year, e.created_at,
              s.id AS subject_id, s.name_en AS subject_name_en, s.name_om AS subject_name_om, s.name_am AS subject_name_am,
              (SELECT COUNT(*) FROM exam_questions q WHERE q.exam_id = e.id) AS question_count
       FROM exams e
       JOIN subjects s ON e.subject_id = s.id
       ${where}
       ORDER BY e.year DESC NULLS LAST, e.created_at DESC`,
      params
    );

    let hasActiveSub = req.user.role === "admin";
    if (!hasActiveSub) {
      const status = await getSubscriptionStatus(req.user.id);
      hasActiveSub = status.active;
    }

    const exams = result.rows.map((e) => ({
      ...e,
      question_count: parseInt(e.question_count, 10),
      locked: !(req.user.role === "admin" || hasActiveSub || e.is_free),
    }));

    res.json({ exams, has_access: hasActiveSub });
  } catch (err) {
    console.error("List exams error:", err);
    res.status(500).json({ error: "Could not load exams." });
  }
});

async function checkExamUnlocked(req, examId) {
  const examRow = await query("SELECT grade, exam_type, is_free FROM exams WHERE id=$1", [examId]);
  if (examRow.rows.length === 0) return { exists: false, unlocked: false };
  const exam = examRow.rows[0];

  // Grade-appropriateness: practice exams are grade-exact; model/past
  // ministry exams are shared across the grade band (see the comment on
  // GET /exams above for why).
  if (req.user.role === "student") {
    const studentGrade = req.user.grade;
    const bandGrade = [5, 6].includes(studentGrade) ? 6 : 8;
    const gradeOk = exam.exam_type === "practice"
      ? exam.grade === studentGrade
      : exam.grade === bandGrade;
    if (!gradeOk) return { exists: true, unlocked: false, wrongGrade: true };
  }

  if (req.user.role === "admin" || exam.is_free) return { exists: true, unlocked: true };
  const status = await getSubscriptionStatus(req.user.id);
  return { exists: true, unlocked: status.active };
}

// GET /api/exams/:id/questions — ordered questions + choices, WITHOUT
// revealing which choice is correct or the explanation (that only comes
// back once the student actually answers, via POST .../answer).
router.get("/exams/:id/questions", requireAuth, async (req, res) => {
  try {
    const { exists, unlocked, wrongGrade } = await checkExamUnlocked(req, req.params.id);
    if (!exists) return res.status(404).json({ error: "Exam not found." });
    if (wrongGrade) return res.status(403).json({ error: "This exam isn't available for your grade." });
    if (!unlocked) return res.status(403).json({ error: "An active subscription is required for this exam." });

    const questions = await query(
      `SELECT id, order_index, question_text, timer_seconds
       FROM exam_questions WHERE exam_id=$1 ORDER BY order_index, id`,
      [req.params.id]
    );
    const choices = await query(
      `SELECT c.id, c.question_id, c.label, c.choice_text
       FROM exam_choices c
       JOIN exam_questions q ON c.question_id = q.id
       WHERE q.exam_id=$1 ORDER BY c.label`,
      [req.params.id]
    );

    const byQuestion = {};
    choices.rows.forEach((c) => {
      byQuestion[c.question_id] = byQuestion[c.question_id] || [];
      byQuestion[c.question_id].push(c);
    });

    res.json(
      questions.rows.map((q) => ({ ...q, choices: byQuestion[q.id] || [] }))
    );
  } catch (err) {
    console.error("Load exam questions error:", err);
    res.status(500).json({ error: "Could not load exam questions." });
  }
});

// POST /api/exams/:id/attempts — start (or resume) an attempt.
router.post("/exams/:id/attempts", requireAuth, async (req, res) => {
  try {
    const { exists, unlocked, wrongGrade } = await checkExamUnlocked(req, req.params.id);
    if (!exists) return res.status(404).json({ error: "Exam not found." });
    if (wrongGrade) return res.status(403).json({ error: "This exam isn't available for your grade." });
    if (!unlocked) return res.status(403).json({ error: "An active subscription is required for this exam." });

    const existing = await query(
      `SELECT id FROM exam_attempts WHERE user_id=$1 AND exam_id=$2 AND completed_at IS NULL
       ORDER BY started_at DESC LIMIT 1`,
      [req.user.id, req.params.id]
    );
    if (existing.rows.length > 0) {
      return res.json({ attempt_id: existing.rows[0].id, resumed: true });
    }

    const created = await query(
      `INSERT INTO exam_attempts (user_id, exam_id) VALUES ($1,$2) RETURNING id`,
      [req.user.id, req.params.id]
    );
    res.json({ attempt_id: created.rows[0].id, resumed: false });
  } catch (err) {
    console.error("Start exam attempt error:", err);
    res.status(500).json({ error: "Could not start the exam." });
  }
});

// POST /api/exams/attempts/:attemptId/answer — the core interaction: the
// student picks a choice, we grade it immediately and hand back whether it
// was correct, which choice actually was correct, and the explanation.
router.post("/exams/attempts/:attemptId/answer", requireAuth, async (req, res) => {
  try {
    const { question_id, choice_id } = req.body;
    if (!question_id) return res.status(400).json({ error: "question_id is required." });

    const attempt = await query(
      `SELECT * FROM exam_attempts WHERE id=$1 AND user_id=$2`,
      [req.params.attemptId, req.user.id]
    );
    if (attempt.rows.length === 0) return res.status(404).json({ error: "Attempt not found." });
    if (attempt.rows[0].completed_at) return res.status(400).json({ error: "This exam attempt is already complete." });

    const question = await query(
      `SELECT id, explanation FROM exam_questions WHERE id=$1 AND exam_id=$2`,
      [question_id, attempt.rows[0].exam_id]
    );
    if (question.rows.length === 0) return res.status(404).json({ error: "Question not found in this exam." });

    const correctChoice = await query(
      `SELECT id, label, choice_text FROM exam_choices WHERE question_id=$1 AND is_correct=true LIMIT 1`,
      [question_id]
    );
    const correct = correctChoice.rows[0] || null;
    const isCorrect = !!(correct && choice_id && String(correct.id) === String(choice_id));

    await query(
      `INSERT INTO exam_answers (attempt_id, question_id, selected_choice_id, is_correct)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (attempt_id, question_id)
       DO UPDATE SET selected_choice_id=$3, is_correct=$4, answered_at=now()`,
      [req.params.attemptId, question_id, choice_id || null, isCorrect]
    );

    res.json({
      is_correct: isCorrect,
      correct_choice_id: correct ? correct.id : null,
      correct_label: correct ? correct.label : null,
      explanation: question.rows[0].explanation,
    });
  } catch (err) {
    console.error("Answer exam question error:", err);
    res.status(500).json({ error: "Could not record your answer." });
  }
});

// POST /api/exams/attempts/:attemptId/complete — finalize score.
router.post("/exams/attempts/:attemptId/complete", requireAuth, async (req, res) => {
  try {
    const attempt = await query(
      `SELECT * FROM exam_attempts WHERE id=$1 AND user_id=$2`,
      [req.params.attemptId, req.user.id]
    );
    if (attempt.rows.length === 0) return res.status(404).json({ error: "Attempt not found." });

    const totals = await query(
      `SELECT COUNT(*) FILTER (WHERE is_correct) AS correct, COUNT(*) AS answered
       FROM exam_answers WHERE attempt_id=$1`,
      [req.params.attemptId]
    );
    const questionCount = await query(
      `SELECT COUNT(*) c FROM exam_questions WHERE exam_id=$1`,
      [attempt.rows[0].exam_id]
    );
    const total = parseInt(questionCount.rows[0].c, 10) || 1;
    const correct = parseInt(totals.rows[0].correct, 10);
    const score = Math.round((correct / total) * 1000) / 10;

    await query(
      `UPDATE exam_attempts SET completed_at=now(), score=$1 WHERE id=$2`,
      [score, req.params.attemptId]
    );

    res.json({ score, correct, total, answered: parseInt(totals.rows[0].answered, 10) });
  } catch (err) {
    console.error("Complete exam attempt error:", err);
    res.status(500).json({ error: "Could not complete the exam." });
  }
});

module.exports = router;
