const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
} = require("../controllers/authController");
const {
  registerLimiter,
  loginLimiter,
} = require("../middleware/rateLimiter");

// Register Route
router.post("/register", registerLimiter, registerUser);

// Login Route
router.post("/login", loginLimiter, loginUser);

module.exports = router;