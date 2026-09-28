const express = require("express");
const { query } = require("../db");

const router = express.Router();

// GET /api/public/subjects?grade_group=7-8  (or 5-6)
// Returns distinct subject names available in that grade group, for the
// teacher registration form's subject picker (no login required yet).
router.get("/subjects", async (req, res) => {
  const gradeGroup = req.query.grade_group;
  const gradesMap = { "5-6": [5, 6], "7-8": [7, 8] };
  const grades = gradesMap[gradeGroup];
  if (!grades) {
    return res.status(400).json({ error: "grade_group must be '5-6' or '7-8'." });
  }

  const result = await query(
    `SELECT DISTINCT name_en, name_om, name_am FROM subjects
     WHERE grade = ANY($1::int[]) ORDER BY name_en`,
    [grades]
  );
  res.json(result.rows);
});

module.exports = router;
