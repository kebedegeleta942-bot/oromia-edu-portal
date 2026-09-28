require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./src/routes/auth");
const materialsRoutes = require("./src/routes/materials");
const subscriptionRoutes = require("./src/routes/subscriptions");
const adminRoutes = require("./src/routes/admin");
const aiRoutes = require("./src/routes/ai");
const teacherRoutes = require("./src/routes/teacher");
const publicRoutes = require("./src/routes/public");
const examRoutes = require("./src/routes/exams");

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  exposedHeaders: ["Content-Disposition"],
}));
app.use(express.json());

// Basic brute-force protection on auth endpoints.
// For production at scale, back this with Redis instead of in-memory storage.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in a few minutes." },
});
app.use("/api/auth", authLimiter);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", apiLimiter);

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api", materialsRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/public", publicRoutes);
app.use("/api", examRoutes);

// NOTE: uploaded files are intentionally NOT served via express.static.
// Materials require an active subscription (see /api/materials/:id/download)
// and payment proofs are admin-only (see /api/admin/payments/:id/proof).
// This prevents anyone from guessing a URL and bypassing payment/privacy checks.

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes("not allowed")) {
    return res.status(400).json({ error: err.message });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Oromia Edu Portal API running on http://localhost:${PORT}`);
});
