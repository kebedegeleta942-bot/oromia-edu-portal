const express = require("express");
const path = require("path");
const { query } = require("../db");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { uploadMaterial } = require("../middleware/upload");
const { sendSMS } = require("../utils/sms");
const { renderSms } = require("../utils/smsTemplates");

const router = express.Router();
router.use(requireAuth, requireAdmin);

// ---------- Overview ----------
router.get("/overview", async (req, res) => {
  const students = await query("SELECT COUNT(*) c FROM users WHERE role='student'");
  const teachers = await query("SELECT COUNT(*) c FROM users WHERE role='teacher' AND teacher_status='approved'");
  const pendingTeachers = await query("SELECT COUNT(*) c FROM users WHERE role='teacher' AND teacher_status='pending'");
  const activeSubs = await query(
    "SELECT COUNT(*) c FROM subscriptions WHERE status='approved' AND end_date >= CURRENT_DATE"
  );
  const pending = await query("SELECT COUNT(*) c FROM subscriptions WHERE status='pending'");
  const materials = await query("SELECT COUNT(*) c FROM materials");
  const pendingSubmissions = await query("SELECT COUNT(*) c FROM material_submissions WHERE status='pending'");
  const revenueRow = await query(
    "SELECT COALESCE(SUM(amount),0) total FROM subscriptions WHERE status='approved'"
  );

  // Students per grade (5,6,7,8) — for the grade-distribution donut chart.
  const gradeRows = await query(
    `SELECT grade, COUNT(*) c FROM users WHERE role='student' AND grade IS NOT NULL
     GROUP BY grade ORDER BY grade`
  );
  const gradeDistribution = [5, 6, 7, 8].map((g) => {
    const row = gradeRows.rows.find((r) => Number(r.grade) === g);
    return { grade: g, count: row ? parseInt(row.c, 10) : 0 };
  });

  // Published resource library, broken down by type — for the resources chart.
  const typeRows = await query(
    `SELECT material_type, COUNT(*) c FROM materials GROUP BY material_type`
  );
  const RESOURCE_TYPES = ["reading", "reference", "practice_exam", "past_exam", "teacher_guide"];
  const resourceBreakdown = RESOURCE_TYPES.map((type) => {
    const row = typeRows.rows.find((r) => r.material_type === type);
    return { type, count: row ? parseInt(row.c, 10) : 0 };
  });

  // Students vs teachers, verified/active status — small breakdown for the
  // "who's on the portal" card.
  const activeStudents = await query(
    "SELECT COUNT(*) c FROM users WHERE role='student' AND is_active=true"
  );
  const inactiveStudents = await query(
    "SELECT COUNT(*) c FROM users WHERE role='student' AND is_active=false"
  );

  res.json({
    total_students: parseInt(students.rows[0].c, 10),
    total_teachers: parseInt(teachers.rows[0].c, 10),
    pending_teachers: parseInt(pendingTeachers.rows[0].c, 10),
    active_subscriptions: parseInt(activeSubs.rows[0].c, 10),
    pending_payments: parseInt(pending.rows[0].c, 10),
    total_materials: parseInt(materials.rows[0].c, 10),
    pending_submissions: parseInt(pendingSubmissions.rows[0].c, 10),
    total_revenue: revenueRow.rows[0].total,
    grade_distribution: gradeDistribution,
    resource_breakdown: resourceBreakdown,
    active_students: parseInt(activeStudents.rows[0].c, 10),
    inactive_students: parseInt(inactiveStudents.rows[0].c, 10),
  });
});

// ---------- Academic terms (semester/year calendar) ----------
router.get("/terms", async (req, res) => {
  const result = await query("SELECT * FROM academic_terms ORDER BY term_type, start_date DESC");
  res.json(result.rows);
});

router.post("/terms", async (req, res) => {
  try {
    const { term_type, name, start_date, end_date, is_current } = req.body;
    if (!["semester", "year"].includes(term_type) || !name || !start_date || !end_date) {
      return res.status(400).json({ error: "term_type, name, start_date, and end_date are required." });
    }
    if (is_current) {
      await query("UPDATE academic_terms SET is_current=FALSE WHERE term_type=$1", [term_type]);
    }
    const result = await query(
      `INSERT INTO academic_terms (term_type, name, start_date, end_date, is_current)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [term_type, name, start_date, end_date, !!is_current]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Create term error:", err);
    res.status(500).json({ error: "Could not create term." });
  }
});

router.put("/terms/:id", async (req, res) => {
  try {
    const { name, start_date, end_date, is_current } = req.body;
    const existing = await query("SELECT * FROM academic_terms WHERE id=$1", [req.params.id]);
    if (existing.rows.length === 0) return res.status(404).json({ error: "Term not found." });

    if (is_current) {
      await query("UPDATE academic_terms SET is_current=FALSE WHERE term_type=$1", [existing.rows[0].term_type]);
    }
    const result = await query(
      `UPDATE academic_terms SET name=COALESCE($1,name), start_date=COALESCE($2,start_date),
       end_date=COALESCE($3,end_date), is_current=COALESCE($4,is_current) WHERE id=$5 RETURNING *`,
      [name, start_date, end_date, is_current, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Update term error:", err);
    res.status(500).json({ error: "Could not update term." });
  }
});

// ---------- Payments ----------
router.get("/payments", async (req, res) => {
  const statusFilter = req.query.status || "pending";
  const result = await query(
    `SELECT sub.*, u.full_name, u.email, u.phone, u.role, u.grade, u.teacher_subject, u.teacher_grade_group
     FROM subscriptions sub JOIN users u ON sub.user_id = u.id
     WHERE sub.status = $1
     ORDER BY sub.submitted_at ASC`,
    [statusFilter]
  );
  res.json(result.rows);
});

router.post("/payments/:id/approve", async (req, res) => {
  try {
    const sub = await query(
      `SELECT s.*, u.full_name, u.phone, u.language_pref FROM subscriptions s
       JOIN users u ON s.user_id = u.id WHERE s.id=$1`,
      [req.params.id]
    );
    if (sub.rows.length === 0) return res.status(404).json({ error: "Payment record not found." });
    const record = sub.rows[0];

    // Prefer the exact term dates set at submission time (the admin's real
    // academic calendar). Fall back to a rolling interval only if no term
    // was configured when the payment came in.
    let startDate, endDate, termName = "";
    if (record.term_id) {
      const term = await query("SELECT * FROM academic_terms WHERE id=$1", [record.term_id]);
      if (term.rows.length > 0) {
        startDate = term.rows[0].start_date;
        endDate = term.rows[0].end_date;
        termName = term.rows[0].name;
      }
    }
    if (!endDate) {
      const interval = record.plan_type === "year" ? "1 year" : "6 months";
      const computed = await query(
        `SELECT CURRENT_DATE AS s, (CURRENT_DATE + $1::interval)::date AS e`, [interval]
      );
      startDate = computed.rows[0].s;
      endDate = computed.rows[0].e;
    }

    const updated = await query(
      `UPDATE subscriptions
       SET status='approved', start_date=$1, end_date=$2,
           reviewed_by=$3, reviewed_at=now(), admin_note=$4
       WHERE id=$5 RETURNING *`,
      [startDate, endDate, req.user.id, req.body.note || null, req.params.id]
    );

    const endDateStr = new Date(endDate).toLocaleDateString();
    if (record.phone) {
      // Text the student/teacher back in whichever language they picked
      // at registration (users.language_pref: "en" | "om" | "am").
      const smsText = renderSms("paymentApproved", record.language_pref || "om", {
        name: record.full_name,
        endDateStr,
        termName,
      });
      await sendSMS(record.phone, smsText);
    }

    res.json(updated.rows[0]);
  } catch (err) {
    console.error("Approve payment error:", err);
    res.status(500).json({ error: "Could not approve payment." });
  }
});

router.post("/payments/:id/reject", async (req, res) => {
  try {
    const sub = await query(
      `SELECT s.*, u.phone, u.full_name, u.language_pref FROM subscriptions s
       JOIN users u ON s.user_id = u.id WHERE s.id=$1`,
      [req.params.id]
    );
    if (sub.rows.length === 0) return res.status(404).json({ error: "Payment record not found." });

    const note = req.body.note || "Payment could not be verified.";
    const updated = await query(
      `UPDATE subscriptions SET status='rejected', reviewed_by=$1, reviewed_at=now(), admin_note=$2
       WHERE id=$3 RETURNING *`,
      [req.user.id, note, req.params.id]
    );

    if (sub.rows[0].phone) {
      const smsText = renderSms("paymentRejected", sub.rows[0].language_pref || "om", {
        name: sub.rows[0].full_name,
        note,
      });
      await sendSMS(sub.rows[0].phone, smsText);
    }

    res.json(updated.rows[0]);
  } catch (err) {
    console.error("Reject payment error:", err);
    res.status(500).json({ error: "Could not reject payment." });
  }
});

// Serve a payment proof image/pdf to the admin only
router.get("/payments/:id/proof", async (req, res) => {
  const sub = await query("SELECT payment_proof_path FROM subscriptions WHERE id=$1", [req.params.id]);
  if (sub.rows.length === 0 || !sub.rows[0].payment_proof_path) {
    return res.status(404).json({ error: "No proof file found." });
  }
  const filePath = path.join(__dirname, "..", "..", "uploads", "payment_proofs", sub.rows[0].payment_proof_path);
  res.sendFile(filePath);
});

// ---------- Teacher applications ----------
router.get("/teachers", async (req, res) => {
  const statusFilter = req.query.status || "pending";
  const result = await query(
    `SELECT id, full_name, email, phone, teacher_subject, teacher_grade_group,
            teacher_status, teacher_review_note, created_at
     FROM users WHERE role='teacher' AND teacher_status=$1 ORDER BY created_at ASC`,
    [statusFilter]
  );
  res.json(result.rows);
});

router.get("/teachers/:id/id-document", async (req, res) => {
  const t = await query("SELECT id_document_path FROM users WHERE id=$1 AND role='teacher'", [req.params.id]);
  if (t.rows.length === 0 || !t.rows[0].id_document_path) {
    return res.status(404).json({ error: "No ID document found." });
  }
  const filePath = path.join(__dirname, "..", "..", "uploads", "teacher_ids", t.rows[0].id_document_path);
  res.sendFile(filePath);
});

router.post("/teachers/:id/approve", async (req, res) => {
  const result = await query(
    `UPDATE users SET teacher_status='approved', teacher_review_note=$1
     WHERE id=$2 AND role='teacher'
     RETURNING id, full_name, phone, teacher_subject, teacher_grade_group, language_pref`,
    [req.body.note || null, req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Teacher not found." });
  const t = result.rows[0];
  if (t.phone) {
    const smsText = renderSms("teacherApplicationApproved", t.language_pref || "om", {
      name: t.full_name,
      subject: t.teacher_subject,
      gradeGroup: t.teacher_grade_group,
    });
    await sendSMS(t.phone, smsText);
  }
  res.json(t);
});

router.post("/teachers/:id/reject", async (req, res) => {
  const note = req.body.note || "Application could not be verified.";
  const result = await query(
    `UPDATE users SET teacher_status='rejected', teacher_review_note=$1
     WHERE id=$2 AND role='teacher' RETURNING id, full_name, phone, language_pref`,
    [note, req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Teacher not found." });
  const t = result.rows[0];
  if (t.phone) {
    const smsText = renderSms("teacherApplicationRejected", t.language_pref || "om", {
      name: t.full_name,
      note,
    });
    await sendSMS(t.phone, smsText);
  }
  res.json(t);
});

// ---------- Teacher-submitted materials (review queue) ----------
router.get("/submissions", async (req, res) => {
  const statusFilter = req.query.status || "pending";
  const result = await query(
    `SELECT sub.*, u.full_name AS teacher_name, u.phone AS teacher_phone,
            s.name_en AS subject_name
     FROM material_submissions sub
     JOIN users u ON sub.submitted_by = u.id
     JOIN subjects s ON sub.subject_id = s.id
     WHERE sub.status=$1 ORDER BY sub.submitted_at ASC`,
    [statusFilter]
  );
  res.json(result.rows);
});

router.get("/submissions/:id/file", async (req, res) => {
  const sub = await query("SELECT file_path FROM material_submissions WHERE id=$1", [req.params.id]);
  if (sub.rows.length === 0) return res.status(404).json({ error: "Submission not found." });
  const filePath = path.join(__dirname, "..", "..", "uploads", "materials", sub.rows[0].file_path);
  res.sendFile(filePath);
});

// Approve a submission: publishes it into the live `materials` table.
// Admin can override subject/grade/type/audience/is_free/term before filing
// it, so "English Grade 7 Final Exam, Semester 1" lands exactly where it should.
router.post("/submissions/:id/approve", async (req, res) => {
  try {
    const sub = await query("SELECT * FROM material_submissions WHERE id=$1", [req.params.id]);
    if (sub.rows.length === 0) return res.status(404).json({ error: "Submission not found." });
    const s = sub.rows[0];

    const subject_id = req.body.subject_id || s.subject_id;
    const grade = req.body.grade || s.grade;
    const title = req.body.title || s.title;
    const description = req.body.description ?? s.description;
    const material_type = req.body.material_type || s.material_type;
    const language = req.body.language || s.language;
    const audience = req.body.audience || "both";
    const is_free = !!req.body.is_free;
    const term_id = req.body.term_id || s.term_id;

    const material = await query(
      `INSERT INTO materials
        (subject_id, grade, title, description, material_type, language, file_path,
         is_free, audience, term_id, uploaded_by, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now()) RETURNING *`,
      [subject_id, grade, title, description, material_type, language, s.file_path,
       is_free, audience, term_id, s.submitted_by]
    );

    const updated = await query(
      `UPDATE material_submissions SET status='approved', admin_note=$1, created_material_id=$2,
       reviewed_by=$3, reviewed_at=now() WHERE id=$4 RETURNING *`,
      [req.body.note || null, material.rows[0].id, req.user.id, req.params.id]
    );

    const teacher = await query("SELECT phone, language_pref FROM users WHERE id=$1", [s.submitted_by]);
    if (teacher.rows[0] && teacher.rows[0].phone) {
      const smsText = renderSms("submissionApproved", teacher.rows[0].language_pref || "om", { title });
      await sendSMS(teacher.rows[0].phone, smsText);
    }

    res.json({ submission: updated.rows[0], material: material.rows[0] });
  } catch (err) {
    console.error("Approve submission error:", err);
    res.status(500).json({ error: "Could not approve submission." });
  }
});

router.post("/submissions/:id/reject", async (req, res) => {
  try {
    const note = req.body.note || "Could not be published as submitted.";
    const sub = await query(
      `UPDATE material_submissions SET status='rejected', admin_note=$1, reviewed_by=$2, reviewed_at=now()
       WHERE id=$3 RETURNING *`,
      [note, req.user.id, req.params.id]
    );
    if (sub.rows.length === 0) return res.status(404).json({ error: "Submission not found." });

    const teacher = await query("SELECT phone, language_pref FROM users WHERE id=$1", [sub.rows[0].submitted_by]);
    if (teacher.rows[0] && teacher.rows[0].phone) {
      const smsText = renderSms("submissionRejected", teacher.rows[0].language_pref || "om", {
        title: sub.rows[0].title,
        note,
      });
      await sendSMS(teacher.rows[0].phone, smsText);
    }

    res.json(sub.rows[0]);
  } catch (err) {
    console.error("Reject submission error:", err);
    res.status(500).json({ error: "Could not reject submission." });
  }
});

// ---------- Content management (admin's own direct uploads) ----------
router.get("/materials", async (req, res) => {
  const result = await query(
    `SELECT m.*, s.name_en AS subject_name FROM materials m
     JOIN subjects s ON m.subject_id = s.id ORDER BY m.created_at DESC`
  );
  res.json(result.rows);
});

router.post("/materials", uploadMaterial.single("file"), async (req, res) => {
  try {
    const { subject_id, grade, title, description, material_type, language, audience, term_id } = req.body;
    if (!subject_id || !grade || !title || !material_type || !req.file) {
      return res.status(400).json({ error: "subject_id, grade, title, material_type, and file are required." });
    }
    // Reading materials are free by default unless explicitly overridden.
    const is_free = req.body.is_free !== undefined ? !!req.body.is_free : material_type === "reading";

    const result = await query(
      `INSERT INTO materials
        (subject_id, grade, title, description, material_type, language, file_path,
         is_free, audience, term_id, uploaded_by, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now()) RETURNING *`,
      [subject_id, grade, title, description || null, material_type, language || "om",
       req.file.filename, is_free, audience || "student", term_id || null, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Add material error:", err);
    res.status(500).json({ error: "Could not add material." });
  }
});

router.delete("/materials/:id", async (req, res) => {
  await query("DELETE FROM materials WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

router.post("/subjects", async (req, res) => {
  const { name_en, name_om, name_am, grade } = req.body;
  if (!name_en || !grade) return res.status(400).json({ error: "name_en and grade are required." });
  const result = await query(
    "INSERT INTO subjects (name_en, name_om, name_am, grade) VALUES ($1,$2,$3,$4) RETURNING *",
    [name_en, name_om || null, name_am || null, grade]
  );
  res.status(201).json(result.rows[0]);
});

// ---------- User management ----------
router.get("/students", async (req, res) => {
  const result = await query(
    `SELECT id, full_name, email, phone, grade, school, zone, woreda, is_active, created_at
     FROM users WHERE role='student' ORDER BY created_at DESC`
  );
  res.json(result.rows);
});

router.post("/students/:id/toggle-active", async (req, res) => {
  const result = await query(
    "UPDATE users SET is_active = NOT is_active WHERE id=$1 AND role='student' RETURNING id, is_active",
    [req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Student not found." });
  res.json(result.rows[0]);
});

// ---------- Settings ----------
router.get("/settings", async (req, res) => {
  const result = await query("SELECT key, value FROM settings ORDER BY key");
  res.json(result.rows);
});

router.put("/settings/:key", async (req, res) => {
  const { value } = req.body;
  const result = await query(
    "UPDATE settings SET value=$1 WHERE key=$2 RETURNING *",
    [value, req.params.key]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Setting not found." });
  res.json(result.rows[0]);
});

// ---------- Exams (question bank authoring) ----------
router.get("/exams", async (req, res) => {
  const { subject_id, grade } = req.query;
  const conditions = [];
  const params = [];
  if (subject_id) { params.push(subject_id); conditions.push(`e.subject_id = $${params.length}`); }
  if (grade) { params.push(grade); conditions.push(`e.grade = $${params.length}`); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await query(
    `SELECT e.*, s.name_en AS subject_name_en,
            (SELECT COUNT(*) FROM exam_questions q WHERE q.exam_id = e.id) AS question_count
     FROM exams e JOIN subjects s ON e.subject_id = s.id
     ${where} ORDER BY e.year DESC NULLS LAST, e.created_at DESC`,
    params
  );
  res.json(result.rows.map((r) => ({ ...r, question_count: parseInt(r.question_count, 10) })));
});

router.post("/exams", async (req, res) => {
  const { subject_id, grade, title, exam_type, year, is_free } = req.body;
  if (!subject_id || !grade || !title) {
    return res.status(400).json({ error: "subject_id, grade, and title are required." });
  }
  // Model exams and past ministry exams are shared across a whole grade
  // band (Grade 6 for Grades 5-6, Grade 8 for Grades 7-8) — see the
  // comment in routes/exams.js. Creating one at any other grade would
  // make it permanently unreachable, so reject that here rather than
  // let it silently sit invisible to every student.
  if ((exam_type === "mock" || exam_type === "past_exam") && ![6, 8].includes(parseInt(grade, 10))) {
    return res.status(400).json({ error: "Model exams and past ministry exams must be set to Grade 6 or Grade 8." });
  }
  const result = await query(
    `INSERT INTO exams (subject_id, grade, title, exam_type, year, is_free, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [subject_id, grade, title, exam_type || "practice", year || null, !!is_free, req.user.id]
  );
  res.status(201).json(result.rows[0]);
});

router.put("/exams/:id", async (req, res) => {
  const { title, exam_type, year, is_free } = req.body;
  const result = await query(
    `UPDATE exams SET title=COALESCE($1,title), exam_type=COALESCE($2,exam_type),
     year=COALESCE($3,year), is_free=COALESCE($4,is_free)
     WHERE id=$5 RETURNING *`,
    [title, exam_type, year, is_free, req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: "Exam not found." });
  res.json(result.rows[0]);
});

router.delete("/exams/:id", async (req, res) => {
  const result = await query("DELETE FROM exams WHERE id=$1 RETURNING id", [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Exam not found." });
  res.json({ deleted: true });
});

router.get("/exams/:id/questions", async (req, res) => {
  const questions = await query(
    `SELECT id, order_index, question_text, explanation, timer_seconds
     FROM exam_questions WHERE exam_id=$1 ORDER BY order_index, id`,
    [req.params.id]
  );
  const choices = await query(
    `SELECT c.id, c.question_id, c.label, c.choice_text, c.is_correct
     FROM exam_choices c JOIN exam_questions q ON c.question_id = q.id
     WHERE q.exam_id=$1 ORDER BY c.label`,
    [req.params.id]
  );
  const byQuestion = {};
  choices.rows.forEach((c) => {
    byQuestion[c.question_id] = byQuestion[c.question_id] || [];
    byQuestion[c.question_id].push(c);
  });
  res.json(questions.rows.map((q) => ({ ...q, choices: byQuestion[q.id] || [] })));
});

// Create one question with its 4 choices in a single call — matches the
// "one question at a time" admin editor: question text, explanation,
// optional per-question timer, and exactly one choice marked correct.
router.post("/exams/:id/questions", async (req, res) => {
  const { question_text, explanation, timer_seconds, order_index, choices } = req.body;
  if (!question_text || !Array.isArray(choices) || choices.length < 2) {
    return res.status(400).json({ error: "question_text and at least 2 choices are required." });
  }
  if (!choices.some((c) => c.is_correct)) {
    return res.status(400).json({ error: "Mark exactly one choice as the correct answer." });
  }

  const qResult = await query(
    `INSERT INTO exam_questions (exam_id, order_index, question_text, explanation, timer_seconds)
     VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [req.params.id, order_index || 0, question_text, explanation || null, timer_seconds || 60]
  );
  const questionId = qResult.rows[0].id;

  for (const c of choices) {
    await query(
      `INSERT INTO exam_choices (question_id, label, choice_text, is_correct) VALUES ($1,$2,$3,$4)`,
      [questionId, c.label, c.choice_text, !!c.is_correct]
    );
  }

  res.status(201).json({ id: questionId });
});

router.put("/exams/questions/:id", async (req, res) => {
  const { question_text, explanation, timer_seconds, order_index, choices } = req.body;
  await query(
    `UPDATE exam_questions SET question_text=COALESCE($1,question_text), explanation=$2,
     timer_seconds=COALESCE($3,timer_seconds), order_index=COALESCE($4,order_index) WHERE id=$5`,
    [question_text, explanation || null, timer_seconds, order_index, req.params.id]
  );

  if (Array.isArray(choices)) {
    if (!choices.some((c) => c.is_correct)) {
      return res.status(400).json({ error: "Mark exactly one choice as the correct answer." });
    }
    await query("DELETE FROM exam_choices WHERE question_id=$1", [req.params.id]);
    for (const c of choices) {
      await query(
        `INSERT INTO exam_choices (question_id, label, choice_text, is_correct) VALUES ($1,$2,$3,$4)`,
        [req.params.id, c.label, c.choice_text, !!c.is_correct]
      );
    }
  }

  res.json({ updated: true });
});

router.delete("/exams/questions/:id", async (req, res) => {
  const result = await query("DELETE FROM exam_questions WHERE id=$1 RETURNING id", [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Question not found." });
  res.json({ deleted: true });
});

module.exports = router;
