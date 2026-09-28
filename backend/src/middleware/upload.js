const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

function makeStorage(subfolder) {
  const dest = path.join(__dirname, "..", "..", "uploads", subfolder);
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, dest),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeName = crypto.randomBytes(16).toString("hex") + ext;
      cb(null, safeName);
    },
  });
}

const ALLOWED_PROOF_TYPES = [".jpg", ".jpeg", ".png", ".pdf", ".webp"];
const ALLOWED_MATERIAL_TYPES = [".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx"];

function fileFilterFactory(allowedExts) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExts.includes(ext)) {
      return cb(new Error(`File type ${ext} not allowed.`));
    }
    cb(null, true);
  };
}

const maxSize = (parseInt(process.env.MAX_UPLOAD_MB, 10) || 8) * 1024 * 1024;

const uploadPaymentProof = multer({
  storage: makeStorage("payment_proofs"),
  fileFilter: fileFilterFactory(ALLOWED_PROOF_TYPES),
  limits: { fileSize: maxSize },
});

const uploadMaterial = multer({
  storage: makeStorage("materials"),
  fileFilter: fileFilterFactory(ALLOWED_MATERIAL_TYPES),
  limits: { fileSize: maxSize * 3 },
});

const uploadTeacherId = multer({
  storage: makeStorage("teacher_ids"),
  fileFilter: fileFilterFactory(ALLOWED_PROOF_TYPES),
  limits: { fileSize: maxSize },
});

module.exports = { uploadPaymentProof, uploadMaterial, uploadTeacherId };
