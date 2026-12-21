const mongoose = require("mongoose");
const DocumentChunk = require("../models/DocumentChunk");

const DEFAULT_TOP_K = 5;
const DEFAULT_MAX_CONTEXT_CHARS = 12000;
const BM25_K1 = 1.5;
const BM25_B = 0.75;
const MAX_PHRASE_BOOST = 1.5;

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
  "can", "could", "did", "do", "does", "for", "from", "had", "has", "have",
  "how", "i", "in", "into", "is", "it", "its", "may", "me", "might", "my",
  "no", "not", "of", "on", "or", "our", "please", "should", "so", "some",
  "tell", "than", "that", "the", "their", "them", "then", "there", "these",
  "they", "this", "those", "to", "us", "was", "we", "were", "what", "when",
  "where", "which", "who", "why", "will", "with", "would", "you", "your",
]);

const BROAD_QUERY_PATTERNS = [
  /\b(summarize|summary|summarise|overview|recap|brief|tldr|tl;dr)\b/i,
  /\b(key|main|important|core)\s+(points?|ideas?|topics?|concepts?|takeaways?|highlights?)\b/i,
  /\b(explain|review|outline|list|cover|describe|analyze|analyse|read|check)\b.{0,40}\b(notes?|material|document|pdf|file|uploaded|chapter|lecture|slides?|paper|this|it|everything|all)\b/i,
  /\bwhat(?:'s|\s+is|\s+are)\s+(this|that|it|these|those|this\s+(?:pdf|file|paper|document|note))\b/i,
  /\bwhat(?:'s| is)\s+(in|covered in|about)\s+(the|my|this|these)\b/i,
  /\bgive\s+me\s+(?:a\s+)?(?:summary|overview|notes|highlights|key points?)\b/i,
];

const normalizePhrase = (text) => {
  if (typeof text !== "string") return "";
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#._/\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

/**
 * Lowercase tokenizer that removes common stopwords while preserving
 * technical terms, acronyms, version numbers, and numeric tokens.
 */
const tokenize = (text) => {
  if (typeof text !== "string" || !text.trim()) {
    return [];
  }

  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#._/\-\s]/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^[._/-]+|[._/-]+$/g, ""))
    .filter((token) => {
      if (!token) return false;
      if (STOPWORDS.has(token)) return false;
      // Preserve numbers and technical tokens like C++, C#
      if (token.length >= 2 || /\d/.test(token)) return true;
      return false;
    });
};

const isBroadQuery = (question) => {
  if (typeof question !== "string" || !question.trim()) {
    return false;
  }
  return BROAD_QUERY_PATTERNS.some((pattern) => pattern.test(question));
};

const getPositiveInt = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : fallback;
};

/**
 * Compute evenly spaced representative indices within [0, length - 1].
 */
const getSpreadIndices = (length, count) => {
  if (count <= 0 || length <= 0) return [];
  if (count >= length) {
    return Array.from({ length }, (_, i) => i);
  }
  if (count === 1) return [0];

  const indices = [];
  const step = (length - 1) / (count - 1);
  for (let i = 0; i < count; i++) {
    const idx = Math.round(i * step);
    if (!indices.includes(idx)) {
      indices.push(idx);
    }
  }
  return indices;
};

/**
 * Select representative chunks across all uploaded files in round-robin order.
 */
const selectRepresentativeChunks = (chunks, topK) => {
  const byFile = new Map();
  for (const chunk of chunks) {
    const key = String(chunk.file || chunk.fileName);
    if (!byFile.has(key)) {
      byFile.set(key, []);
    }
    byFile.get(key).push(chunk);
  }

  const orderedPerFile = Array.from(byFile.values()).map((fileChunks) => {
    const sorted = [...fileChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
    const spread = getSpreadIndices(sorted.length, Math.min(sorted.length, topK));
    const spreadSet = new Set(spread);
    const primary = spread.map((i) => sorted[i]);
    const remainder = sorted.filter((_, i) => !spreadSet.has(i));
    return [...primary, ...remainder];
  });

  const selected = [];
  let round = 0;
  while (selected.length < topK) {
    let addedInRound = false;
    for (const fileChunks of orderedPerFile) {
      if (round < fileChunks.length) {
        selected.push({
          ...fileChunks[round],
          score: 0,
        });
        addedInRound = true;
        if (selected.length >= topK) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
};

/**
 * Rank chunks using BM25 (k1 = 1.5, b = 0.75) with a modest exact-phrase boost.
 */
const rankChunksBM25 = (chunks, question) => {
  const queryTokens = tokenize(question);
  if (queryTokens.length === 0 || chunks.length === 0) {
    return [];
  }

  const uniqueQueryTerms = Array.from(new Set(queryTokens));
  const normalizedQueryPhrase = normalizePhrase(question);
  const usePhraseBoost =
    normalizedQueryPhrase.includes(" ") && queryTokens.length >= 2;

  const docs = chunks.map((chunk) => {
    const tokens = tokenize(chunk.content);
    const tf = new Map();
    for (const token of tokens) {
      tf.set(token, (tf.get(token) || 0) + 1);
    }
    return {
      chunk,
      tokens,
      tf,
      length: tokens.length,
      normalizedContent: usePhraseBoost ? normalizePhrase(chunk.content) : "",
    };
  });

  const N = docs.length;
  const totalLength = docs.reduce((sum, doc) => sum + doc.length, 0);
  const avgdl = totalLength / N || 1;

  // Document frequency for each unique query term
  const df = new Map();
  for (const term of uniqueQueryTerms) {
    let count = 0;
    for (const doc of docs) {
      if (doc.tf.has(term)) count += 1;
    }
    df.set(term, count);
  }

  const scored = [];
  for (const doc of docs) {
    let bm25Score = 0;

    for (const term of uniqueQueryTerms) {
      const freq = doc.tf.get(term) || 0;
      if (freq === 0) continue;

      const docFreq = df.get(term) || 0;
      // Standard non-negative BM25 IDF variant
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const numerator = freq * (BM25_K1 + 1);
      const denominator =
        freq + BM25_K1 * (1 - BM25_B + BM25_B * (doc.length / avgdl));
      bm25Score += idf * (numerator / denominator);
    }

    if (bm25Score <= 0) {
      continue;
    }

    let finalScore = bm25Score;
    if (
      usePhraseBoost &&
      doc.normalizedContent.includes(normalizedQueryPhrase)
    ) {
      // Modest capped boost so exact phrases help rank without dominating BM25
      const boost = Math.min(MAX_PHRASE_BOOST, bm25Score * 0.25 + 0.25);
      finalScore += boost;
    }

    scored.push({
      ...doc.chunk,
      score: Number(finalScore.toFixed(4)),
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.chunkIndex - b.chunkIndex;
  });

  return scored;
};

/**
 * Enforce topK and combined character budget across returned chunks.
 */
const enforceLimits = (rankedChunks, topK, maxContextChars) => {
  const result = [];
  let totalChars = 0;

  for (const chunk of rankedChunks) {
    if (result.length >= topK) break;

    const content = typeof chunk.content === "string" ? chunk.content : "";
    if (!content) continue;

    if (totalChars + content.length <= maxContextChars) {
      result.push({
        file: chunk.file,
        fileName: chunk.fileName,
        chunkIndex: chunk.chunkIndex,
        content,
        tokenEstimate: chunk.tokenEstimate || 0,
        score: chunk.score || 0,
      });
      totalChars += content.length;
    } else if (result.length === 0) {
      // Ensure at least a truncated slice if the single best chunk exceeds budget
      const truncated = content.slice(0, maxContextChars).trim();
      if (truncated) {
        result.push({
          file: chunk.file,
          fileName: chunk.fileName,
          chunkIndex: chunk.chunkIndex,
          content: truncated,
          tokenEstimate: Math.ceil(truncated.length / 4),
          score: chunk.score || 0,
        });
      }
      break;
    }
  }

  return result;
};

/**
 * Retrieve the most relevant document chunks for a student's question,
 * strictly scoped by both chatId and userId.
 */
const retrieveRelevantChunks = async ({
  chatId,
  userId,
  question,
  topK = DEFAULT_TOP_K,
  maxContextChars = DEFAULT_MAX_CONTEXT_CHARS,
} = {}) => {
  if (
    !chatId ||
    !userId ||
    !mongoose.Types.ObjectId.isValid(chatId) ||
    !mongoose.Types.ObjectId.isValid(userId)
  ) {
    return [];
  }

  const safeTopK = getPositiveInt(topK, DEFAULT_TOP_K);
  const safeMaxChars = getPositiveInt(
    maxContextChars,
    DEFAULT_MAX_CONTEXT_CHARS
  );

  const chunks = await DocumentChunk.find({
    chat: chatId,
    user: userId,
  })
    .select("file fileName chunkIndex content tokenEstimate")
    .sort({ file: 1, chunkIndex: 1 })
    .lean();

  if (!chunks || chunks.length === 0) {
    return [];
  }

  if (isBroadQuery(question) || tokenize(question).length === 0) {
    const representative = selectRepresentativeChunks(chunks, safeTopK);
    return enforceLimits(representative, safeTopK, safeMaxChars);
  }

  const ranked = rankChunksBM25(chunks, question);
  return enforceLimits(ranked, safeTopK, safeMaxChars);
};

module.exports = {
  retrieveRelevantChunks,
  tokenize,
  isBroadQuery,
  rankChunksBM25,
};
