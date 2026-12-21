const mongoose = require("mongoose");
const fs = require("fs-extra");
const path = require("path");
const Chat = require("../models/Chat");
const File = require("../models/File");
const Message = require("../models/Message");
const DocumentChunk = require("../models/DocumentChunk");
const { extractTextFromPDF } = require("../utils/pdfParser");
const { validateFileSignature } = require("../utils/fileSignature");
const { cleanText, chunkText } = require("../utils/textChunker");

const cleanupTempFile = async (filePath) => {
  if (!filePath) return;
  try {
    if (await fs.pathExists(filePath)) {
      await fs.remove(filePath);
    }
  } catch {
    // Ignore cleanup errors to avoid masking the primary response
  }
};

const cleanupPartialUploadRecords = async ({ fileId, chatId, userId }) => {
  if (!fileId) return;

  try {
    await DocumentChunk.deleteMany({
      file: fileId,
      chat: chatId,
      user: userId,
    });
  } catch {
    // Ignore cleanup errors to avoid masking the primary response
  }

  try {
    await Message.deleteMany({
      fileId,
      chat: chatId,
    });
  } catch {
    // Ignore cleanup errors to avoid masking the primary response
  }

  try {
    await File.deleteOne({
      _id: fileId,
      chat: chatId,
      user: userId,
    });
  } catch {
    // Ignore cleanup errors to avoid masking the primary response
  }
};

const isDuplicateKeyError = (error) => {
  if (!error) return false;
  if (error.code === 11000) return true;
  if (Array.isArray(error.writeErrors)) {
    return error.writeErrors.some((writeErr) => writeErr && writeErr.code === 11000);
  }
  return false;
};

const uploadFile = async (req, res) => {
  let createdFile = null;
  let ownerChatId = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const { chatId } = req.body;

    if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
      await cleanupTempFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: "Valid Chat ID is required",
      });
    }

    // Verify the chat belongs to the authenticated user
    const chat = await Chat.findOne({
      _id: chatId,
      user: req.user.id,
    });

    if (!chat) {
      await cleanupTempFile(req.file.path);
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    ownerChatId = chat._id;

    let extractedText = "";
    let generatedChunks = [];

    const extension = path.extname(req.file.originalname).toLowerCase();

    const signatureCheck = await validateFileSignature(req.file.path, extension);
    if (!signatureCheck.valid) {
      await cleanupTempFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: signatureCheck.reason,
      });
    }

    if (extension === ".pdf") {
      extractedText = await extractTextFromPDF(req.file.path);

      const cleanedText = cleanText(extractedText);
      if (cleanedText) {
        generatedChunks = chunkText(cleanedText);
      }
    }

    const file = await File.create({
      chat: chat._id,
      user: req.user.id,
      originalName: req.file.originalname,
      storedName: req.file.filename,
      fileType: extension,
      fileSize: req.file.size,
      extractedText,
    });

    createdFile = file;

    if (generatedChunks.length > 0) {
      const chunkDocs = generatedChunks.map((chunk) => ({
        chat: chat._id,
        user: req.user.id,
        file: file._id,
        fileName: file.originalName,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        tokenEstimate: chunk.tokenEstimate,
      }));

      await DocumentChunk.insertMany(chunkDocs, { ordered: true });
    }

    // Create a chat message for the uploaded file
    await Message.create({
      chat: chat._id,
      sender: "user",
      type: "file",
      fileId: file._id,
    });

    res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      file,
    });
  } catch (error) {
    if (createdFile) {
      await cleanupPartialUploadRecords({
        fileId: createdFile._id,
        chatId: ownerChatId,
        userId: req.user.id,
      });
    }

    await cleanupTempFile(req.file?.path);

    if (isDuplicateKeyError(error)) {
      console.error("Upload duplicate chunk error");
      return res.status(409).json({
        success: false,
        message: "Duplicate document chunks detected for this upload.",
      });
    }

    console.error("Upload error:", error?.name || "Error");

    res.status(500).json({
      success: false,
      message: "Unable to upload file",
    });
  }
};

const getFiles = async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Valid Chat ID is required",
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

    const files = await File.find({
      chat: chat._id,
      user: req.user.id,
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      files,
    });
  } catch (error) {
    console.error("Get files error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to retrieve files",
    });
  }
};

module.exports = {
  uploadFile,
  getFiles,
};