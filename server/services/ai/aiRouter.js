const { AIProviderError } = require("./providerUtils");

const DEFAULT_TIMEOUT_MS = 25000;
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_BASE_BACKOFF_MS = 400;
const DEFAULT_MAX_RETRY_DELAY_MS = 3000;
const DEFAULT_TRANSIENT_COOLDOWN_MS = 30000;
const DEFAULT_AUTH_COOLDOWN_MS = 5 * 60 * 1000;

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const computeBackoffDelay = ({ attempt, baseBackoffMs, retryAfterMs, maxRetryDelayMs }) => {
  if (typeof retryAfterMs === "number" && retryAfterMs > 0) {
    return Math.min(retryAfterMs, maxRetryDelayMs);
  }
  const exponential = baseBackoffMs * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * Math.max(50, baseBackoffMs * 0.5));
  return Math.min(exponential + jitter, maxRetryDelayMs);
};

const pickAggregateCategory = (errors) => {
  if (!errors || errors.length === 0) return "no_provider";

  const categories = errors.map((e) => e.category);
  if (categories.every((c) => c === "auth_error")) return "auth_error";
  if (categories.every((c) => c === "rate_limit")) return "rate_limit";
  if (categories.every((c) => c === "timeout")) return "timeout";
  if (categories.some((c) => c === "rate_limit") && !categories.some((c) => c === "unavailable")) {
    return "rate_limit";
  }
  if (categories.some((c) => c === "unavailable")) return "unavailable";
  if (categories.some((c) => c === "timeout")) return "timeout";
  if (categories.some((c) => c === "auth_error")) return "auth_error";
  return "no_provider";
};

const createAIRouter = ({
  providers = [],
  timeoutMs = parsePositiveInt(process.env.AI_REQUEST_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
  maxRetries = DEFAULT_MAX_RETRIES,
  baseBackoffMs = DEFAULT_BASE_BACKOFF_MS,
  maxRetryDelayMs = DEFAULT_MAX_RETRY_DELAY_MS,
  transientCooldownMs = DEFAULT_TRANSIENT_COOLDOWN_MS,
  authCooldownMs = DEFAULT_AUTH_COOLDOWN_MS,
  sleep = defaultSleep,
  now = () => Date.now(),
  logger = console,
} = {}) => {
  // providerName -> cooldown expiration timestamp (ms)
  const cooldowns = new Map();

  const isInCooldown = (providerName) => {
    const expiresAt = cooldowns.get(providerName);
    if (!expiresAt) return false;
    if (now() >= expiresAt) {
      cooldowns.delete(providerName);
      return false;
    }
    return true;
  };

  const setCooldown = (providerName, error) => {
    if (error.category === "auth_error") {
      cooldowns.set(providerName, now() + authCooldownMs);
      return;
    }
    if (
      error.category === "rate_limit" ||
      error.category === "unavailable" ||
      error.category === "timeout"
    ) {
      const duration =
        typeof error.retryAfterMs === "number" && error.retryAfterMs > 0
          ? Math.max(transientCooldownMs, error.retryAfterMs)
          : transientCooldownMs;
      cooldowns.set(providerName, now() + duration);
    }
  };

  const clearCooldown = (providerName) => {
    cooldowns.delete(providerName);
  };

  const generate = async (promptInput) => {
    const configuredProviders = providers.filter((p) => p && p.isConfigured());
    if (configuredProviders.length === 0) {
      throw new AIProviderError({
        message: "No AI provider configured",
        category: "no_provider",
      });
    }

    const activeProviders = configuredProviders.filter(
      (p) => !isInCooldown(p.name)
    );

    if (activeProviders.length === 0) {
      throw new AIProviderError({
        message: "All AI providers are currently in cooldown",
        category: "no_provider",
      });
    }

    const errors = [];

    for (const provider of activeProviders) {
      const models =
        Array.isArray(provider.models) && provider.models.length > 0
          ? provider.models
          : [];

      let providerFailedWithAuth = false;

      for (const model of models) {
        if (providerFailedWithAuth) break;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          const startedAt = now();

          try {
            const text = await provider.generate({
              model,
              promptInput,
              timeoutMs,
            });

            const durationMs = now() - startedAt;
            clearCooldown(provider.name);
            logger.log(
              `[AI] ok provider=${provider.name} model=${model} durationMs=${durationMs}`
            );
            return text;
          } catch (rawError) {
            const durationMs = now() - startedAt;
            const error =
              rawError instanceof AIProviderError
                ? rawError
                : new AIProviderError({
                    message: "Unexpected provider failure",
                    category: "unknown",
                    provider: provider.name,
                    model,
                    retryable: false,
                  });

            errors.push(error);

            logger.warn(
              `[AI] fail provider=${provider.name} model=${model} status=${error.status ?? "n/a"} category=${error.category} durationMs=${durationMs} attempt=${attempt + 1}`
            );

            // Never retry invalid auth or bad requests
            if (error.category === "auth_error") {
              providerFailedWithAuth = true;
              setCooldown(provider.name, error);
              break;
            }

            if (error.category === "invalid_request") {
              break;
            }

            // If Retry-After exceeds our inline wait budget, fail over immediately
            if (
              typeof error.retryAfterMs === "number" &&
              error.retryAfterMs > maxRetryDelayMs
            ) {
              setCooldown(provider.name, error);
              break;
            }

            const canRetry = error.retryable && attempt < maxRetries;
            if (canRetry) {
              const delayMs = computeBackoffDelay({
                attempt,
                baseBackoffMs,
                retryAfterMs: error.retryAfterMs,
                maxRetryDelayMs,
              });
              await sleep(delayMs);
              continue;
            }

            // Exhausted retries for this model; apply cooldown only if provider-level outage
            if (error.category === "rate_limit" || error.category === "unavailable" || error.category === "timeout") {
              setCooldown(provider.name, error);
            }
            break;
          }
        }
      }
    }

    const aggregateCategory = pickAggregateCategory(errors);
    const lastError = errors[errors.length - 1];

    throw new AIProviderError({
      message: "All AI providers failed",
      category: aggregateCategory,
      provider: lastError?.provider || "unknown",
      model: lastError?.model || "unknown",
      status: lastError?.status ?? null,
      retryable: false,
    });
  };

  return {
    generate,
    isInCooldown,
    clearCooldown,
    cooldowns,
  };
};

module.exports = {
  createAIRouter,
  DEFAULT_TIMEOUT_MS,
};
