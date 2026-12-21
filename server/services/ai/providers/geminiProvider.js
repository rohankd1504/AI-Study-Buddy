const { GoogleGenAI } = require("@google/genai");
const { buildPrompt } = require("../promptBuilder");
const {
  normalizeProviderError,
  parseRetryAfterMs,
  parseModelList,
  withTimeout,
} = require("../providerUtils");

const DEFAULT_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

const createGeminiProvider = ({
  apiKey = process.env.GEMINI_API_KEY,
  models = parseModelList(process.env.GEMINI_MODEL, DEFAULT_GEMINI_MODELS),
  client = null,
} = {}) => {
  const getClient = () => {
    if (client) return client;
    if (!apiKey || !apiKey.trim()) return null;
    return new GoogleGenAI({ apiKey: apiKey.trim() });
  };

  let cachedClient = client;

  return {
    name: "gemini",
    models,

    isConfigured() {
      return Boolean(cachedClient || (apiKey && apiKey.trim()));
    },

    async generate({ model, promptInput, timeoutMs }) {
      if (!cachedClient) {
        cachedClient = getClient();
      }
      if (!cachedClient) {
        throw normalizeProviderError({
          error: { status: 401 },
          provider: "gemini",
          model,
        });
      }

      const prompt = buildPrompt(promptInput);

      try {
        const response = await withTimeout(
          cachedClient.models.generateContent({
            model,
            contents: prompt,
          }),
          timeoutMs
        );

        const text = response?.text;
        if (typeof text !== "string" || !text.trim()) {
          throw new Error("Empty response from Gemini");
        }

        return text;
      } catch (error) {
        const retryAfterHeader =
          error?.headers?.get?.("retry-after") ||
          error?.headers?.["retry-after"] ||
          error?.response?.headers?.["retry-after"] ||
          null;

        throw normalizeProviderError({
          error,
          provider: "gemini",
          model,
          retryAfterMs: parseRetryAfterMs(retryAfterHeader),
        });
      }
    },
  };
};

module.exports = {
  createGeminiProvider,
  DEFAULT_GEMINI_MODELS,
};
