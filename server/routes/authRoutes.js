const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");
const {
  registerLimiter,
  loginLimiter,
  emailLimiter,
} = require("../middleware/rateLimiter");

// Register Route
router.post("/register", registerLimiter, registerUser);

// Login Route
router.post("/login", loginLimiter, loginUser);

// Email Verification Routes
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", emailLimiter, resendVerification);

// Password Reset Routes
router.post("/forgot-password", emailLimiter, forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;