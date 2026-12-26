const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  validateRegister,
  validateLogin,
  validateEmailOnly,
  validateTokenOnly,
  validateResetPassword,
} = require("../validators/requestValidators");
const {
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
} = require("../services/emailService");

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const EMAIL_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds per account

const generateTokenPair = () => {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
};

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const isWithinCooldown = (lastSentAt) => {
  if (!lastSentAt) return false;
  return Date.now() - new Date(lastSentAt).getTime() < EMAIL_RESEND_COOLDOWN_MS;
};

// Register User
const registerUser = async (req, res) => {
  try {
    const validation = validateRegister(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { name, email: normalizedEmail, password } = validation.data;

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate one-time email verification token (store hash only)
    const { rawToken, tokenHash } = generateTokenPair();

    // Create user (explicitly unverified)
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS),
      emailVerificationLastSentAt: new Date(),
      welcomeEmailSent: false,
    });

    const emailResult = await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });

    res.status(201).json({
      success: true,
      requiresVerification: true,
      emailSent: emailResult.sent,
      message: emailResult.sent
        ? "Account created! Please check your email to verify your account before logging in."
        : "Account created! We couldn't send the verification email right now. Please try resending it from the login page.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        emailVerified: false,
      },
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }
    console.error("Register error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to register user",
    });
  }
};

// Login User
const loginUser = async (req, res) => {
  try {
    const validation = validateLogin(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { email: normalizedEmail, password } = validation.data;
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid password",
      });
    }

    // Only block explicitly unverified accounts (existing users with undefined remain allowed)
    if (user.emailVerified === false) {
      return res.status(403).json({
        success: false,
        requiresVerification: true,
        message: "Please verify your email address before logging in.",
      });
    }

    // Generate JWT Token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Success Response
    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error?.name || "Error");
    res.status(500).json({
      success: false,
      message: "Unable to login",
    });
  }
};

// Verify Email
const verifyEmail = async (req, res) => {
  try {
    const validation = validateTokenOnly(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification link.",
      });
    }

    const tokenHash = hashToken(validation.data.token);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationExpires");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification link.",
      });
    }

    const shouldSendWelcome = !user.welcomeEmailSent;

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    user.welcomeEmailSent = true;
    await user.save();

    if (shouldSendWelcome) {
      // Non-blocking: verification succeeds even if welcome email hits quota
      sendWelcomeEmail({ to: user.email, name: user.name }).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully! You can now log in.",
    });
  } catch (error) {
    console.error("Verify email error:", error?.name || "Error");
    return res.status(500).json({
      success: false,
      message: "Unable to verify email",
    });
  }
};

// Resend Verification Email (generic response prevents email enumeration)
const resendVerification = async (req, res) => {
  const genericMessage =
    "If an unverified account exists for that email, a verification link has been sent.";

  try {
    const validation = validateEmailOnly(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { email } = validation.data;
    const user = await User.findOne({ email }).select(
      "+emailVerificationLastSentAt"
    );

    if (!user || user.emailVerified !== false) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    if (isWithinCooldown(user.emailVerificationLastSentAt)) {
      return res.status(429).json({
        success: false,
        message: "Please wait a minute before requesting another verification email.",
      });
    }

    const { rawToken, tokenHash } = generateTokenPair();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpires = new Date(
      Date.now() + VERIFICATION_TOKEN_TTL_MS
    );
    user.emailVerificationLastSentAt = new Date();
    await user.save();

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error("Resend verification error:", error?.name || "Error");
    return res.status(500).json({
      success: false,
      message: "Unable to send verification email",
    });
  }
};

// Forgot Password (generic response prevents email enumeration)
const forgotPassword = async (req, res) => {
  const genericMessage =
    "If an account exists for that email, a password reset link has been sent.";

  try {
    const validation = validateEmailOnly(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const { email } = validation.data;
    const user = await User.findOne({ email }).select(
      "+passwordResetLastSentAt"
    );

    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    if (isWithinCooldown(user.passwordResetLastSentAt)) {
      return res.status(429).json({
        success: false,
        message: "Please wait a minute before requesting another password reset email.",
      });
    }

    const { rawToken, tokenHash } = generateTokenPair();
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    user.passwordResetLastSentAt = new Date();
    await user.save();

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
    });

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    console.error("Forgot password error:", error?.name || "Error");
    return res.status(500).json({
      success: false,
      message: "Unable to process password reset request",
    });
  }
};

// Reset Password
const resetPassword = async (req, res) => {
  try {
    const validation = validateResetPassword(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const tokenHash = hashToken(validation.data.token);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select("+passwordResetTokenHash +passwordResetExpires");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset link.",
      });
    }

    user.password = await bcrypt.hash(validation.data.password, 10);
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.emailVerified = true; // Proves inbox ownership
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully! You can now log in.",
    });
  } catch (error) {
    console.error("Reset password error:", error?.name || "Error");
    return res.status(500).json({
      success: false,
      message: "Unable to reset password",
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
};
