const express = require("express");
const bcrypt = require("bcrypt");
const { query } = require("../db");
const { signToken } = require("../middleware/auth");
const { uploadTeacherId } = require("../middleware/upload");
const { sendSMS, getAdminAlertPhone } = require("../utils/sms");

const router = express.Router();

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// POST /api/auth/register  — student self-registration
router.post("/register", async (req, res) => {
  try {
    const {
      full_name, email, phone, password, grade,
      school, zone, woreda, guardian_name, guardian_phone, language_pref,
    } = req.body;

    if (!full_name || !email || !password || !grade) {
      return res.status(400).json({ error: "Full name, email, password, and grade are required." });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }
    if (![5, 6, 7, 8].includes(parseInt(grade, 10))) {
      return res.status(400).json({ error: "Grade must be 5, 6, 7, or 8." });
    }

    const existing = await query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO users
        (full_name, email, phone, password_hash, role, grade, school, zone, woreda,
         guardian_name, guardian_phone, language_pref)
       VALUES ($1,$2,$3,$4,'student',$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, full_name, email, role, grade, language_pref`,
      [full_name, email.toLowerCase(), phone || null, hash, grade, school || null,
       zone || null, woreda || null, guardian_name || null, guardian_phone || null,
       language_pref || "om"]
    );

    const user = result.rows[0];
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// POST /api/auth/register-teacher — teacher self-registration with ID upload
// multipart/form-data: full_name, email, phone, password, teacher_subject,
// teacher_grade_group ('5-6' or '7-8'), language_pref, id_document (file)
router.post("/register-teacher", uploadTeacherId.single("id_document"), async (req, res) => {
  try {
    const {
      full_name, email, phone, password,
      teacher_subject, teacher_grade_group, language_pref,
    } = req.body;

    if (!full_name || !email || !password || !teacher_subject || !teacher_grade_group) {
      return res.status(400).json({
        error: "Full name, email, password, subject, and grade group are required.",
      });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }
    if (!["5-6", "7-8"].includes(teacher_grade_group)) {
      return res.status(400).json({ error: "Grade group must be '5-6' or '7-8'." });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Please upload your school ID for verification." });
    }

    const existing = await query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO users
        (full_name, email, phone, password_hash, role, teacher_subject, teacher_grade_group,
         id_document_path, teacher_status, language_pref)
       VALUES ($1,$2,$3,$4,'teacher',$5,$6,$7,'pending',$8)
       RETURNING id, full_name, email, role, teacher_subject, teacher_grade_group, teacher_status, language_pref`,
      [full_name, email.toLowerCase(), phone || null, hash, teacher_subject,
       teacher_grade_group, req.file.filename, language_pref || "om"]
    );

    const user = result.rows[0];
    const token = signToken(user);

    // Notify admin that a new teacher application needs review.
    const adminPhone = await getAdminAlertPhone();
    if (adminPhone) {
      await sendSMS(
        adminPhone,
        `New teacher application: ${full_name} (${teacher_subject}, Grade ${teacher_grade_group}). Please review in the admin dashboard.`
      );
    }

    res.status(201).json({ token, user });
  } catch (err) {
    console.error("Teacher register error:", err);
    res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// POST /api/auth/login  — students, teachers, and admins
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const result = await query(
      `SELECT id, full_name, email, password_hash, role, is_active, language_pref,
              grade, teacher_subject, teacher_grade_group, teacher_status
       FROM users WHERE email=$1`,
      [email.toLowerCase()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const user = result.rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: "This account has been deactivated. Contact the admin." });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    delete user.password_hash;
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed. Please try again." });
  }
});

module.exports = router;
