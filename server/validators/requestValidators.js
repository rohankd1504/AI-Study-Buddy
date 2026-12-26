const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateRegister = (body = {}) => {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || !email || !password) {
    return { valid: false, message: "Please fill all fields" };
  }

  if (name.length < 2 || name.length > 100) {
    return {
      valid: false,
      message: "Name must be between 2 and 100 characters",
    };
  }

  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, message: "Please enter a valid email address" };
  }

  if (password.length < 8 || password.length > 128) {
    return {
      valid: false,
      message: "Password must be between 8 and 128 characters",
    };
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);

  if (!hasUpper || !hasLower || !hasDigit) {
    return {
      valid: false,
      message:
        "Password must include at least one uppercase letter, one lowercase letter, and one number",
    };
  }

  return { valid: true, data: { name, email, password } };
};

const validateLogin = (body = {}) => {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return { valid: false, message: "Please enter email and password" };
  }

  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, message: "Please enter a valid email address" };
  }

  return { valid: true, data: { email, password } };
};

const validateCreateChat = (body = {}) => {
  if (body.title === undefined) {
    return { valid: true, data: { title: "New Chat" } };
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!title || title.length > 100) {
    return {
      valid: false,
      message: "Chat title must be between 1 and 100 characters",
    };
  }

  return { valid: true, data: { title } };
};

const validateRenameChat = (body = {}) => {
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!title || title.length > 100) {
    return {
      valid: false,
      message: "Chat title must be between 1 and 100 characters",
    };
  }

  return { valid: true, data: { title } };
};

const validateMessage = (body = {}) => {
  const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (!chatId || !content) {
    return { valid: false, message: "Chat ID and content are required" };
  }

  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    return { valid: false, message: "Invalid Chat ID" };
  }

  if (content.length > 8000) {
    return {
      valid: false,
      message: "Message must not exceed 8000 characters",
    };
  }

  return { valid: true, data: { chatId, content } };
};

const validatePasswordStrength = (password) => {
  if (password.length < 8 || password.length > 128) {
    return {
      valid: false,
      message: "Password must be between 8 and 128 characters",
    };
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);

  if (!hasUpper || !hasLower || !hasDigit) {
    return {
      valid: false,
      message:
        "Password must include at least one uppercase letter, one lowercase letter, and one number",
    };
  }

  return { valid: true };
};

const validateEmailOnly = (body = {}) => {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email) {
    return { valid: false, message: "Please enter your email address" };
  }

  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    return { valid: false, message: "Please enter a valid email address" };
  }

  return { valid: true, data: { email } };
};

const validateTokenOnly = (body = {}) => {
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token || token.length < 16 || token.length > 256) {
    return { valid: false, message: "Invalid or missing token" };
  }
  return { valid: true, data: { token } };
};

const validateResetPassword = (body = {}) => {
  const tokenCheck = validateTokenOnly(body);
  if (!tokenCheck.valid) {
    return tokenCheck;
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return { valid: false, message: "Please enter a new password" };
  }

  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.valid) {
    return passwordCheck;
  }

  return {
    valid: true,
    data: { token: tokenCheck.data.token, password },
  };
};

module.exports = {
  validateRegister,
  validateLogin,
  validateCreateChat,
  validateRenameChat,
  validateMessage,
  validateEmailOnly,
  validateTokenOnly,
  validateResetPassword,
};
