const jwt = require("jsonwebtoken");

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      full_name: user.full_name,
      grade: user.grade,
      teacher_status: user.teacher_status,
      teacher_subject: user.teacher_subject,
      teacher_grade_group: user.teacher_grade_group,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Not authenticated." });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired session. Please log in again." });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

function requireTeacher(req, res, next) {
  if (!req.user || req.user.role !== "teacher") {
    return res.status(403).json({ error: "Teacher access required." });
  }
  next();
}

// Teacher accounts exist as soon as they register, but can only access
// resources or submit materials once an admin has approved their
// application (see users.teacher_status).
function requireApprovedTeacher(req, res, next) {
  if (!req.user || req.user.role !== "teacher") {
    return res.status(403).json({ error: "Teacher access required." });
  }
  if (req.user.teacher_status !== "approved") {
    return res.status(403).json({
      error: "Your teacher application is still under review. You'll be notified by SMS once approved.",
    });
  }
  next();
}

module.exports = { signToken, requireAuth, requireAdmin, requireTeacher, requireApprovedTeacher };
