const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const createJsonRateLimiter = ({
  windowMs,
  limit,
  message,
  keyGenerator,
}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    handler: (req, res) => {
      return res.status(429).json({
        success: false,
        message,
      });
    },
  });

const loginLimiter = createJsonRateLimiter({
  windowMs: parsePositiveInt(
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS,
    15 * 60 * 1000 // 15 minutes
  ),
  limit: parsePositiveInt(process.env.LOGIN_RATE_LIMIT_MAX, 10),
  message:
    "Too many login attempts. Please wait a few minutes and try again.",
});

const registerLimiter = createJsonRateLimiter({
  windowMs: parsePositiveInt(
    process.env.REGISTER_RATE_LIMIT_WINDOW_MS,
    60 * 60 * 1000 // 1 hour
  ),
  limit: parsePositiveInt(process.env.REGISTER_RATE_LIMIT_MAX, 10),
  message:
    "Too many registration attempts from this network. Please try again later.",
});

const aiMessageLimiter = createJsonRateLimiter({
  windowMs: parsePositiveInt(
    process.env.AI_RATE_LIMIT_WINDOW_MS,
    60 * 60 * 1000 // 1 hour
  ),
  limit: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX, 30),
  keyGenerator: (req) => {
    if (req.user && req.user.id) {
      return `user:${req.user.id}`;
    }
    return `ip:${ipKeyGenerator(req.ip)}`;
  },
  message:
    "You have reached your AI message limit for now. Please try again shortly.",
});

const emailLimiter = createJsonRateLimiter({
  windowMs: parsePositiveInt(
    process.env.EMAIL_RATE_LIMIT_WINDOW_MS,
    15 * 60 * 1000 // 15 minutes
  ),
  limit: parsePositiveInt(process.env.EMAIL_RATE_LIMIT_MAX, 5),
  message:
    "Too many email requests. Please wait a few minutes and try again.",
});

module.exports = {
  loginLimiter,
  registerLimiter,
  aiMessageLimiter,
  emailLimiter,
};
