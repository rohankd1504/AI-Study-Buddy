const mongoose = require("mongoose");
const Message = require("../models/Message");
const Chat = require("../models/Chat");
const {
  generateAIResponse,
  getUserFriendlyErrorMessage,
} = require("../services/aiService");
const { retrieveRelevantChunks } = require("../services/retrievalService");
const { validateMessage } = require("../validators/requestValidators");

const MAX_RETRIEVED_CHUNKS = 5;
const MAX_CONTEXT_CHARS = 12000;
const MAX_HISTORY_MESSAGES = 6;

// In-memory guard preventing duplicate simultaneous submissions per user & chat
const inFlightRequests = new Set();

// Send Message
const sendMessage = async (req, res) => {
  let requestKey = null;

  try {
    const validation = validateMessage(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { chatId, content } = validation.data;

    // Verify the chat belongs to the authenticated user
    const chat = await Chat.findOne({
      _id: chatId,
      user: req.user.id,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    requestKey = `${String(req.user.id)}:${String(chat._id)}`;
    if (inFlightRequests.has(requestKey)) {
      return res.status(409).json({
        success: false,
        message: "Your previous message is still being processed. Please wait a moment.",
      });
    }
    inFlightRequests.add(requestKey);

    // Save user's message
    const userMessage = await Message.create({
      chat: chat._id,
      sender: "user",
      content,
    });

    // Retrieve top-k relevant document chunks strictly scoped to this chat & user
    const retrievedChunks = await retrieveRelevantChunks({
      chatId: chat._id,
      userId: req.user.id,
      question: content,
      topK: MAX_RETRIEVED_CHUNKS,
      maxContextChars: MAX_CONTEXT_CHARS,
    });

    // Retrieve last 6 previous text messages (excluding file messages & current question)
    const recentMessages = await Message.find({
      chat: chat._id,
      _id: { $ne: userMessage._id },
      type: { $ne: "file" },
      content: { $exists: true, $ne: "" },
    })
      .select("sender content createdAt")
      .sort({ createdAt: -1 })
      .limit(MAX_HISTORY_MESSAGES)
      .lean();

    // Reverse into chronological order (oldest -> newest)
    const conversationHistory = recentMessages.reverse();

    // Generate AI response
    let aiReply;

    try {
      aiReply = await generateAIResponse({
        question: content,
        chunks: retrievedChunks,
        history: conversationHistory,
      });
    } catch (error) {
      console.error(
        "AI generation failed:",
        error?.category || "unknown",
        error?.status ?? "n/a"
      );
      aiReply = getUserFriendlyErrorMessage(error);
    }

    // Save AI message
    const aiMessage = await Message.create({
      chat: chat._id,
      sender: "ai",
      content: aiReply,
    });

    // Update chat
    await Chat.findOneAndUpdate(
      { _id: chat._id, user: req.user.id },
      { lastMessage: content }
    );

    res.status(201).json({
      success: true,
      message: userMessage,
      aiMessage,
    });

  } catch (error) {
    console.error("Send message error:", error?.name || "Error");

    res.status(500).json({
      success: false,
      message: "Unable to send message",
    });
  } finally {
    if (requestKey) {
      inFlightRequests.delete(requestKey);
    }
  }
};

// Get Messages
const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Chat ID",
      });
    }

    // Verify the chat belongs to the authenticated user
    const chat = await Chat.findOne({
      _id: chatId,
      user: req.user.id,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    const messages = await Message.find({
      chat: chat._id,
    })
      .populate("fileId")
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      messages,
    });

  } catch (error) {
    console.error("Get messages error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to retrieve messages",
    });
  }
};

module.exports = {
  sendMessage,
  getMessages,
};