const express = require("express");
const { query } = require("../db");
const { requireAuth, requireApprovedTeacher } = require("../middleware/auth");
const { uploadMaterial } = require("../middleware/upload");
const { sendSMS, getAdminAlertPhone } = require("../utils/sms");

const router = express.Router();

// GET /api/teacher/me — current teacher's application status (works even
// while pending, so the dashboard can show the right banner).
router.get("/me", requireAuth, async (req, res) => {
  if (req.user.role !== "teacher") return res.status(403).json({ error: "Teacher access required." });
  const result = await query(
    `SELECT id, full_name, email, phone, teacher_subject, teacher_grade_group,
            teacher_status, teacher_review_note, created_at
     FROM users WHERE id=$1`,
    [req.user.id]
  );
  res.json(result.rows[0]);
});

// POST /api/teacher/submissions — upload a resource for admin review
// multipart/form-data: subject_id, grade, title, description, material_type,
// language, term_id (optional), file
router.post("/submissions", requireAuth, requireApprovedTeacher, uploadMaterial.single("file"), async (req, res) => {
  try {
    const { subject_id, grade, title, description, material_type, language, term_id } = req.body;
    if (!subject_id || !grade || !title || !material_type || !req.file) {
      return res.status(400).json({ error: "subject_id, grade, title, material_type, and file are required." });
    }

    const result = await query(
      `INSERT INTO material_submissions
        (submitted_by, subject_id, grade, title, description, material_type, language, file_path, term_id, status, submitted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending', now()) RETURNING *`,
      [req.user.id, subject_id, grade, title, description || null, material_type,
       language || "om", req.file.filename, term_id || null]
    );

    const adminPhone = await getAdminAlertPhone();
    if (adminPhone) {
      await sendSMS(adminPhone, `New material submitted for review by ${req.user.full_name}: "${title}". Please review in the admin dashboard.`);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Teacher submission error:", err);
    res.status(500).json({ error: "Could not submit material. Please try again." });
  }
});

// GET /api/teacher/submissions — the teacher's own submissions + status
router.get("/submissions", requireAuth, requireApprovedTeacher, async (req, res) => {
  const result = await query(
    `SELECT sub.*, s.name_en AS subject_name FROM material_submissions sub
     JOIN subjects s ON sub.subject_id = s.id
     WHERE sub.submitted_by=$1 ORDER BY sub.submitted_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

module.exports = router;
