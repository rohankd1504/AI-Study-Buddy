const express = require("express");
const router = express.Router();

const {
  createChat,
  getChats,
  renameChat,
  deleteChat,
} = require("../controllers/chatController");

const protect = require("../middleware/authMiddleware");

// Create Chat
router.post("/", protect, createChat);

// Get All Chats
router.get("/", protect, getChats);

// Rename Chat
router.put("/:id", protect, renameChat);

// Delete Chat
router.delete("/:id", protect, deleteChat);

module.exports = router;