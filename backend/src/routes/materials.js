const express = require("express");
const path = require("path");
const { query } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getSubscriptionStatus } = require("../utils/subscriptionStatus");

const router = express.Router();

const GRADE_GROUPS = { "5-6": [5, 6], "7-8": [7, 8] };

// GET /api/subjects?grade=7
router.get("/subjects", requireAuth, async (req, res) => {
  try {
    const grade = parseInt(req.query.grade, 10) || req.user.grade || 7;
    const result = await query(
      "SELECT * FROM subjects WHERE grade=$1 ORDER BY name_en",
      [grade]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Get subjects error:", err);
    res.status(500).json({ error: "Could not load subjects." });
  }
});

// For a teacher, only subjects matching their declared subject name AND
// grade group are ever visible
async function getTeacherSubjectIds(user) {
  if (user.role !== "teacher") return null;
  const grades = GRADE_GROUPS[user.teacher_grade_group] || [];
  const result = await query(
    "SELECT id FROM subjects WHERE name_en=$1 AND grade = ANY($2::int[])",
    [user.teacher_subject, grades]
  );
  return result.rows.map((r) => r.id);
}

// GET /api/materials?subject_id=&grade=&type=
router.get("/materials", requireAuth, async (req, res) => {
  try {
    const { subject_id, grade, type } = req.query;
    const conditions = [];
    const params = [];

    // Audience & Role filtering (prefixed with table alias 'm')
    if (req.user.role === "teacher") {
      const allowedSubjectIds = await getTeacherSubjectIds(req.user);
      if (!allowedSubjectIds || allowedSubjectIds.length === 0) {
        return res.json({ materials: [], has_access: false });
      }
      params.push(allowedSubjectIds);
      conditions.push(`m.subject_id = ANY($${params.length}::int[])`);
      conditions.push(`COALESCE(m.audience, 'both') IN ('teacher', 'both')`);
    } else if (req.user.role === "student") {
      conditions.push(`COALESCE(m.audience, 'both') IN ('student', 'both')`);
    }

    // Dynamic search parameters (prefixed with table alias 'm' to avoid ambiguity)
    if (subject_id) {
      params.push(subject_id);
      conditions.push(`m.subject_id = $${params.length}`);
    }
    if (grade) {
      params.push(grade);
      conditions.push(`m.grade = $${params.length}`);
    }
    if (type) {
      params.push(type);
      conditions.push(`m.material_type = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await query(
      `SELECT m.*, s.name_en AS subject_name_en, s.name_om AS subject_name_om, s.name_am AS subject_name_am
       FROM materials m 
       JOIN subjects s ON m.subject_id = s.id
       ${where} 
       ORDER BY m.created_at DESC`,
      params
    );

    let hasActiveSub = req.user.role === "admin";
    if (!hasActiveSub) {
      const status = await getSubscriptionStatus(req.user.id);
      hasActiveSub = status.active;
    }

    const materials = result.rows.map((m) => {
      const isFreeAccess = m.material_type === "reading" || m.is_free;
      const unlocked = req.user.role === "admin" || hasActiveSub || isFreeAccess;
      return {
        ...m,
        file_path: unlocked ? m.file_path : null,
        locked: !unlocked,
        free: isFreeAccess,
      };
    });

    res.json({ materials, has_access: hasActiveSub });
  } catch (err) {
    console.error("List materials error:", err);
    res.status(500).json({ error: "Could not load materials." });
  }
});

// GET /api/materials/:id/download — streams the file if unlocked
router.get("/materials/:id/download", requireAuth, async (req, res) => {
  try {
    const result = await query("SELECT * FROM materials WHERE id=$1", [
      req.params.id,
    ]);
    if (result.rows.length === 0)
      return res.status(404).json({ error: "Material not found." });
    const material = result.rows[0];

    if (req.user.role === "teacher") {
      const allowedSubjectIds = await getTeacherSubjectIds(req.user);
      if (!allowedSubjectIds || !allowedSubjectIds.includes(material.subject_id)) {
        return res
          .status(403)
          .json({ error: "This resource is outside your subject area." });
      }
    }

    const isFreeAccess =
      material.material_type === "reading" || material.is_free;
    if (req.user.role !== "admin" && !isFreeAccess) {
      const status = await getSubscriptionStatus(req.user.id);
      if (!status.active) {
        return res
          .status(403)
          .json({ error: "Subscribe to unlock this resource." });
      }
    }

    const filePath = path.join(
      __dirname,
      "..",
      "..",
      "uploads",
      "materials",
      path.basename(material.file_path)
    );
    // material.title has no file extension (it's a human-typed name like
    // "G6 Algebra Notes - Ch 4"), so a plain res.download(filePath, title)
    // sends the browser a filename with no extension. Depending on the
    // browser/OS, that can make it save as a generic/text file instead of
    // opening as the real PDF/PPT/etc — append the real extension from the
    // stored file so the download always has the correct file type.
    const ext = path.extname(material.file_path);
    const downloadName = material.title.toLowerCase().endsWith(ext.toLowerCase())
      ? material.title
      : `${material.title}${ext}`;
    res.download(filePath, downloadName);
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({ error: "Could not download file." });
  }
});

// GET /api/progress — student's own progress across all materials
router.get("/progress", requireAuth, async (req, res) => {
  try {
    const result = await query(
      `SELECT p.*, m.title, m.material_type, m.subject_id
       FROM progress p 
       JOIN materials m ON p.material_id = m.id
       WHERE p.user_id=$1 
       ORDER BY p.updated_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Get progress error:", err);
    res.status(500).json({ error: "Could not fetch progress." });
  }
});

// POST /api/progress { material_id, status, score }
router.post("/progress", requireAuth, async (req, res) => {
  try {
    const { material_id, status, score } = req.body;
    if (
      !material_id ||
      !["not_started", "in_progress", "completed"].includes(status)
    ) {
      return res
        .status(400)
        .json({ error: "Valid material_id and status are required." });
    }

    await query(
      `INSERT INTO progress (user_id, material_id, status, score, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (user_id, material_id)
       DO UPDATE SET status=$3, score=$4, updated_at=now()`,
      [req.user.id, material_id, status, score ?? null]
    );

    res.json({ ok: true });
  } catch (err) {
    console.error("Progress update error:", err);
    res.status(500).json({ error: "Could not update progress." });
  }
});

// GET /api/progress/summary — student's progress grouped by subject, plus
// a "continue learning" pick. Real data only: no streaks/badges here since
// this app doesn't track daily activity or achievements yet.
router.get("/progress/summary", requireAuth, async (req, res) => {
  try {
    const grade = req.user.grade || 7;

    // Every subject for this student's grade, with how many materials
    // exist in it and how many the student has completed.
    const subjectRows = await query(
      `SELECT s.id, s.name_en, s.name_om, s.name_am,
              COUNT(m.id) AS total_materials,
              COUNT(p.id) FILTER (WHERE p.status = 'completed') AS completed_materials
       FROM subjects s
       LEFT JOIN materials m ON m.subject_id = s.id AND COALESCE(m.audience,'both') IN ('student','both')
       LEFT JOIN progress p ON p.material_id = m.id AND p.user_id = $1
       WHERE s.grade = $2
       GROUP BY s.id, s.name_en, s.name_om, s.name_am
       ORDER BY s.name_en`,
      [req.user.id, grade]
    );

    const subjects = subjectRows.rows.map((r) => ({
      id: r.id,
      name_en: r.name_en,
      name_om: r.name_om,
      name_am: r.name_am,
      total: parseInt(r.total_materials, 10),
      completed: parseInt(r.completed_materials, 10),
      percent: r.total_materials > 0
        ? Math.round((parseInt(r.completed_materials, 10) / parseInt(r.total_materials, 10)) * 100)
        : 0,
    }));

    // Most recently touched "in_progress" item — the "Continue Learning" card.
    const continueRow = await query(
      `SELECT p.material_id, p.updated_at, m.title, s.name_en AS subject_name_en,
              s.name_om AS subject_name_om, s.name_am AS subject_name_am
       FROM progress p
       JOIN materials m ON p.material_id = m.id
       JOIN subjects s ON m.subject_id = s.id
       WHERE p.user_id = $1 AND p.status = 'in_progress'
       ORDER BY p.updated_at DESC LIMIT 1`,
      [req.user.id]
    );

    // Overall counts + average score, across everything the student has
    // actually recorded progress on.
    const totalsRow = await query(
      `SELECT COUNT(*) FILTER (WHERE status='completed') AS completed,
              COUNT(*) FILTER (WHERE status='in_progress') AS in_progress,
              ROUND(AVG(score) FILTER (WHERE score IS NOT NULL), 1) AS avg_score
       FROM progress WHERE user_id = $1`,
      [req.user.id]
    );

    res.json({
      subjects,
      continue_learning: continueRow.rows[0] || null,
      completed_count: parseInt(totalsRow.rows[0].completed, 10),
      in_progress_count: parseInt(totalsRow.rows[0].in_progress, 10),
      avg_score: totalsRow.rows[0].avg_score !== null ? parseFloat(totalsRow.rows[0].avg_score) : null,
    });
  } catch (err) {
    console.error("Progress summary error:", err);
    res.status(500).json({ error: "Could not load progress summary." });
  }
});

module.exports = router;