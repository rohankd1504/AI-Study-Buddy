const multer = require("multer");
const path = require("path");

const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const parsedMaxUploadBytes = Number(process.env.MAX_UPLOAD_SIZE_BYTES);
const MAX_UPLOAD_SIZE_BYTES =
  Number.isFinite(parsedMaxUploadBytes) && parsedMaxUploadBytes > 0
    ? parsedMaxUploadBytes
    : DEFAULT_MAX_UPLOAD_BYTES;

const ALLOWED_FILE_TYPES = {
  ".pdf": ["application/pdf"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
};

// Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },

  filename: (req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + safeName);
  },
});

// File Filter (validates both extension and MIME type)
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimes = ALLOWED_FILE_TYPES[ext];

  if (allowedMimes && allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error("Only PDF, DOCX, PPTX and Images are allowed.");
    err.status = 400;
    cb(err);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
  },
});

module.exports = upload;