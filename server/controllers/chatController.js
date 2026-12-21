const mongoose = require("mongoose");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const File = require("../models/File");
const DocumentChunk = require("../models/DocumentChunk");
const fs = require("fs-extra");
const path = require("path");
const {
  validateCreateChat,
  validateRenameChat,
} = require("../validators/requestValidators");

// Create New Chat
const createChat = async (req, res) => {
  try {
    const validation = validateCreateChat(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const chat = await Chat.create({
      user: req.user.id,
      title: validation.data.title,
    });

    res.status(201).json({
      success: true,
      chat,
    });
  } catch (error) {
    console.error("Create chat error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to create chat",
    });
  }
};

// Get All Chats of Logged-in User
const getChats = async (req, res) => {
  try {
    const chats = await Chat.find({ user: req.user.id }).sort({
      updatedAt: -1,
    });

    res.status(200).json({
      success: true,
      chats,
    });
  } catch (error) {
    console.error("Get chats error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to retrieve chats",
    });
  }
};

// Rename Chat
const renameChat = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Chat ID",
      });
    }

    const validation = validateRenameChat(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { title } = validation.data;

    const chat = await Chat.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
      },
      {
        title,
      },
      {
        new: true,
      }
    );

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    res.json({
      success: true,
      chat,
    });
  } catch (error) {
    console.error("Rename chat error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to rename chat",
    });
  }
};

// Delete Chat
const deleteChat = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Chat ID",
      });
    }

    const chat = await Chat.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    // Get all uploaded files for this chat owned by this user
    const files = await File.find({
      chat: chat._id,
      user: req.user.id,
    });

    // Delete physical files safely using basename to prevent path traversal
    for (const file of files) {
      const safeStoredName = path.basename(file.storedName || "");
      if (!safeStoredName) continue;

      const filePath = path.join(
        __dirname,
        "..",
        "uploads",
        safeStoredName
      );

      if (await fs.pathExists(filePath)) {
        await fs.remove(filePath);
      }
    }

    // Delete MongoDB data
    await DocumentChunk.deleteMany({
      chat: chat._id,
      user: req.user.id,
    });

    await Message.deleteMany({
      chat: chat._id,
    });

    await File.deleteMany({
      chat: chat._id,
      user: req.user.id,
    });

    await Chat.deleteOne({
      _id: chat._id,
      user: req.user.id,
    });

    res.json({
      success: true,
      message: "Chat deleted successfully",
    });

  } catch (error) {
    console.error("Delete chat error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to delete chat",
    });
  }
};
module.exports = {
  createChat,
  getChats,
  renameChat,
  deleteChat,
};