const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");

// Load .env BEFORE validating or importing other files
dotenv.config();

const validateEnv = require("./config/validateEnv");
validateEnv();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const chatRoutes = require("./routes/chatRoutes");
const messageRoutes = require("./routes/messageRoutes");

// Connect Database
connectDB();

const app = express();

// Trust first reverse proxy (Render, Railway, etc.) so rate limiting uses real client IP
app.set("trust proxy", 1);

// Security Headers
app.use(helmet());

// Middleware
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/messages", messageRoutes);

// Test Route
app.get("/", (req, res) => {
  res.json({
    message: "🚀 AI Study Buddy Backend Running Successfully",
  });
});

// Global error handler (prevents leaking stack traces or internal details)
app.use((err, req, res, next) => {
  if (err && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "File exceeds the maximum allowed upload size.",
    });
  }

  if (err && err.status === 403) {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed",
    });
  }

  if (err && err.status === 400) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  console.error("Unhandled server error:", err?.name || "Error");
  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});