const express = require("express");
const { query } = require("../db");
const { requireAuth } = require("../middleware/auth");
const { uploadPaymentProof } = require("../middleware/upload");
const { getSubscriptionStatus } = require("../utils/subscriptionStatus");
const { sendSMS, getAdminAlertContact } = require("../utils/sms");
const { renderSms } = require("../utils/smsTemplates");

const router = express.Router();

// GET /api/subscriptions/status — current user's subscription state
// (works for both students and teachers — the table is user-generic)
router.get("/status", requireAuth, async (req, res) => {
  const status = await getSubscriptionStatus(req.user.id);
  res.json(status);
});

// GET /api/subscriptions/pricing — pricing + payment instructions + the
// current academic terms, so the student/teacher sees real dates before paying.
router.get("/pricing", requireAuth, async (req, res) => {
  const rows = await query(
    `SELECT key, value FROM settings WHERE key IN
     ('semester_price','year_price','currency',
      'payment_instructions_en','payment_instructions_om','payment_instructions_am')`
  );
  const settings = {};
  rows.rows.forEach((r) => { settings[r.key] = r.value; });

  const terms = await query(
    "SELECT * FROM academic_terms WHERE is_current = TRUE ORDER BY term_type"
  );
  settings.current_terms = terms.rows;

  res.json(settings);
});

// POST /api/subscriptions  — student or teacher submits a new payment for review
// multipart/form-data: plan_type, proof (file)
router.post("/", requireAuth, uploadPaymentProof.single("proof"), async (req, res) => {
  try {
    const { plan_type } = req.body;
    if (!["semester", "year"].includes(plan_type)) {
      return res.status(400).json({ error: "plan_type must be 'semester' or 'year'." });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Please upload proof of payment (receipt or screenshot)." });
    }

    const priceRow = await query(
      "SELECT value FROM settings WHERE key=$1",
      [plan_type === "semester" ? "semester_price" : "year_price"]
    );
    const amount = priceRow.rows[0] ? priceRow.rows[0].value : null;

    const termRow = await query(
      "SELECT id FROM academic_terms WHERE term_type=$1 AND is_current=TRUE LIMIT 1",
      [plan_type]
    );
    const termId = termRow.rows[0] ? termRow.rows[0].id : null;

    const result = await query(
      `INSERT INTO subscriptions (user_id, plan_type, term_id, amount, payment_proof_path, status, submitted_at)
       VALUES ($1,$2,$3,$4,$5,'pending', now()) RETURNING *`,
      [req.user.id, plan_type, termId, amount, req.file.filename]
    );

    // Alert the admin by SMS so payments don't sit unreviewed for long.
    const admin = await getAdminAlertContact();
    if (admin.phone) {
      const roleLabel = req.user.role === "teacher" ? "teacher" : "student";
      await sendSMS(
        admin.phone,
        renderSms("paymentSubmitted", "en", {
          adminName: admin.name,
          roleLabel,
          payerName: req.user.full_name,
        })
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Submit payment error:", err);
    res.status(500).json({ error: "Could not submit payment. Please try again." });
  }
});

module.exports = router;
