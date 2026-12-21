const REQUIRED_ENV_VARS = [
  "MONGODB_URI",
  "JWT_SECRET",
  "GEMINI_API_KEY",
];

const validateEnv = () => {
  const missing = REQUIRED_ENV_VARS.filter((key) => {
    const value = process.env[key];
    return typeof value !== "string" || value.trim() === "";
  });

  if (missing.length > 0) {
    console.error(
      `Startup aborted: missing required environment variable(s): ${missing.join(", ")}`
    );
    process.exit(1);
  }
};

module.exports = validateEnv;
