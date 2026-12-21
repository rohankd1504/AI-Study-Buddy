const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getMessages,
} = require("../controllers/messageController");

const protect = require("../middleware/authMiddleware");
const { aiMessageLimiter } = require("../middleware/rateLimiter");

// Send Message
router.post("/", protect, aiMessageLimiter, sendMessage);

// Get Messages of a Chat
router.get("/:chatId", protect, getMessages);

module.exports = router;