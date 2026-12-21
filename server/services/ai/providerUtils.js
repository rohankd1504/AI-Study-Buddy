class AIProviderError extends Error {
  constructor({
    message,
    category = "unknown",
    provider = "unknown",
    model = "unknown",
    status = null,
    retryAfterMs = null,
    retryable = false,
  }) {
    super(message || "AI provider request failed");
    this.name = "AIProviderError";
    this.category = category;
    this.provider = provider;
    this.model = model;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
    this.retryable = retryable;
  }
}

const parseRetryAfterMs = (headerValue) => {
  if (!headerValue) return null;
  const raw = String(headerValue).trim();
  if (!raw) return null;

  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }

  const targetDate = Date.parse(raw);
  if (!Number.isNaN(targetDate)) {
    return Math.max(0, targetDate - Date.now());
  }

  return null;
};

const classifyStatus = (status) => {
  if (status === 429) {
    return { category: "rate_limit", retryable: true };
  }
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return { category: "unavailable", retryable: true };
  }
  if (status === 401 || status === 403) {
    return { category: "auth_error", retryable: false };
  }
  if (status === 400 || status === 404 || status === 422) {
    return { category: "invalid_request", retryable: false };
  }
  return { category: "unknown", retryable: false };
};

const normalizeProviderError = ({ error, provider, model, retryAfterMs = null }) => {
  if (error instanceof AIProviderError) {
    return error;
  }

  const name = error?.name || "";
  const code = error?.code || error?.cause?.code || "";
  const status =
    typeof error?.status === "number"
      ? error.status
      : typeof error?.statusCode === "number"
        ? error.statusCode
        : null;

  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    code === "ETIMEDOUT" ||
    code === "ABORT_ERR"
  ) {
    return new AIProviderError({
      message: "Request timed out",
      category: "timeout",
      provider,
      model,
      status: 504,
      retryAfterMs,
      retryable: true,
    });
  }

  if (status !== null) {
    const { category, retryable } = classifyStatus(status);
    return new AIProviderError({
      message: `Provider returned HTTP ${status}`,
      category,
      provider,
      model,
      status,
      retryAfterMs,
      retryable,
    });
  }

  const isNetworkError =
    name === "TypeError" ||
    ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"].includes(code);

  if (isNetworkError) {
    return new AIProviderError({
      message: "Network error communicating with AI provider",
      category: "unavailable",
      provider,
      model,
      status: null,
      retryAfterMs,
      retryable: true,
    });
  }

  return new AIProviderError({
    message: "Unexpected AI provider error",
    category: "unknown",
    provider,
    model,
    status: null,
    retryAfterMs,
    retryable: false,
  });
};

const withTimeout = (promise, timeoutMs) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Request timed out");
      err.name = "TimeoutError";
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const parseModelList = (envValue, defaults) => {
  if (typeof envValue === "string" && envValue.trim()) {
    const models = envValue
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    if (models.length > 0) {
      return models;
    }
  }
  return defaults;
};

const getUserFriendlyErrorMessage = (error) => {
  const category = error?.category;

  switch (category) {
    case "rate_limit":
      return "⚠️ All AI providers are temporarily rate-limited. Please try again in a minute.";
    case "unavailable":
      return "⚠️ AI providers are temporarily unavailable. Please try again shortly.";
    case "auth_error":
      return "⚠️ AI provider configuration error. Please check the API key setup.";
    case "timeout":
      return "⚠️ The AI request timed out. Please try again.";
    case "no_provider":
      return "⚠️ No AI provider is currently available. Please try again shortly.";
    default:
      if (error?.status === 429) {
        return "⚠️ All AI providers are temporarily rate-limited. Please try again in a minute.";
      }
      if (error?.status === 503) {
        return "⚠️ AI providers are temporarily unavailable. Please try again shortly.";
      }
      if (error?.status === 504) {
        return "⚠️ The AI request timed out. Please try again.";
      }
      if (error?.status === 401 || error?.status === 403) {
        return "⚠️ AI provider configuration error. Please check the API key setup.";
      }
      return "⚠️ No AI provider is currently available. Please try again shortly.";
  }
};

module.exports = {
  AIProviderError,
  parseRetryAfterMs,
  normalizeProviderError,
  withTimeout,
  parseModelList,
  getUserFriendlyErrorMessage,
};
