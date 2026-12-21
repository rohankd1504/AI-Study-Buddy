const { buildPrompt } = require("./ai/promptBuilder");
const { createGeminiProvider } = require("./ai/providers/geminiProvider");
const { createGroqProvider } = require("./ai/providers/groqProvider");
const { createAIRouter } = require("./ai/aiRouter");
const {
  AIProviderError,
  getUserFriendlyErrorMessage,
} = require("./ai/providerUtils");

const defaultRouter = createAIRouter({
  providers: [createGeminiProvider(), createGroqProvider()],
});

const normalizePromptInput = (input, legacyContext) => {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return {
      question: input.question || "",
      chunks: Array.isArray(input.chunks) ? input.chunks : [],
      history: Array.isArray(input.history) ? input.history : [],
      legacyContext: "",
    };
  }

  return {
    question: typeof input === "string" ? input : "",
    chunks: [],
    history: [],
    legacyContext: typeof legacyContext === "string" ? legacyContext : "",
  };
};

// Generate AI Response with multi-provider automatic fallback.
// Supports both:
//   generateAIResponse({ question, chunks, history })
//   generateAIResponse(question, contextString)  [legacy compatibility]
const generateAIResponse = async (input, legacyContext) => {
  const promptInput = normalizePromptInput(input, legacyContext);
  return defaultRouter.generate(promptInput);
};

module.exports = {
  generateAIResponse,
  buildPrompt,
  getUserFriendlyErrorMessage,
  AIProviderError,
};
