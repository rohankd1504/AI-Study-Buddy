const { buildMessages } = require("../promptBuilder");
const {
  normalizeProviderError,
  parseRetryAfterMs,
  parseModelList,
  AIProviderError,
} = require("../providerUtils");

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODELS = [
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
];

const createGroqProvider = ({
  apiKey = process.env.GROQ_API_KEY,
  models = parseModelList(process.env.GROQ_MODEL, DEFAULT_GROQ_MODELS),
  fetchFn = global.fetch,
  endpoint = GROQ_ENDPOINT,
} = {}) => {
  return {
    name: "groq",
    models,

    isConfigured() {
      return Boolean(apiKey && apiKey.trim() && typeof fetchFn === "function");
    },

    async generate({ model, promptInput, timeoutMs }) {
      if (!this.isConfigured()) {
        throw new AIProviderError({
          message: "Groq API key not configured",
          category: "auth_error",
          provider: "groq",
          model,
          status: 401,
          retryable: false,
        });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchFn(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey.trim()}`,
          },
          body: JSON.stringify({
            model,
            messages: buildMessages(promptInput),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const retryAfterMs = parseRetryAfterMs(
            response.headers?.get?.("retry-after")
          );
          throw normalizeProviderError({
            error: { status: response.status },
            provider: "groq",
            model,
            retryAfterMs,
          });
        }

        const data = await response.json();
        const text = data?.choices?.[0]?.message?.content;

        if (typeof text !== "string" || !text.trim()) {
          throw new AIProviderError({
            message: "Empty response from Groq",
            category: "unavailable",
            provider: "groq",
            model,
            status: 502,
            retryable: true,
          });
        }

        return text;
      } catch (error) {
        throw normalizeProviderError({
          error,
          provider: "groq",
          model,
        });
      } finally {
        clearTimeout(timer);
      }
    },
  };
};

module.exports = {
  createGroqProvider,
  DEFAULT_GROQ_MODELS,
  GROQ_ENDPOINT,
};
