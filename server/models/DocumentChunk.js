const mongoose = require("mongoose");

const documentChunkSchema = new mongoose.Schema(
  {
    chat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    file: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "File",
      required: true,
    },

    fileName: {
      type: String,
      required: true,
      trim: true,
    },

    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },

    content: {
      type: String,
      required: true,
    },

    tokenEstimate: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

documentChunkSchema.index({ chat: 1, user: 1 });
documentChunkSchema.index({ file: 1, chunkIndex: 1 });
documentChunkSchema.index(
  { chat: 1, user: 1, file: 1, chunkIndex: 1 },
  { unique: true }
);

module.exports = mongoose.model("DocumentChunk", documentChunkSchema);
