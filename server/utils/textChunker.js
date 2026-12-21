const DEFAULT_CHUNK_SIZE = 2000;
const DEFAULT_OVERLAP = 300;

/**
 * Normalize line breaks and redundant vertical whitespace while preserving
 * paragraph boundaries, code indentation, formulas, and technical symbols.
 */
const cleanText = (text) => {
  if (typeof text !== "string") {
    return "";
  }

  return text
    .replace(/\0/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

/**
 * Lightweight token estimate (~4 characters per token for mixed prose/code).
 */
const estimateTokens = (text) => {
  if (typeof text !== "string") {
    return 0;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }

  return Math.ceil(trimmed.length / 4);
};

const normalizeOptions = (options = {}) => {
  const safeOptions =
    options && typeof options === "object" ? options : {};

  const rawChunkSize = Number(safeOptions.chunkSize);
  const chunkSize =
    Number.isFinite(rawChunkSize) && rawChunkSize >= 1
      ? Math.floor(rawChunkSize)
      : DEFAULT_CHUNK_SIZE;

  const rawOverlap = Number(safeOptions.overlap);
  const desiredOverlap =
    Number.isFinite(rawOverlap) && rawOverlap >= 0
      ? Math.floor(rawOverlap)
      : DEFAULT_OVERLAP;

  const overlap =
    chunkSize === 1 ? 0 : Math.min(desiredOverlap, chunkSize - 1);

  return { chunkSize, overlap };
};

/**
 * Extract the trailing overlap window from a chunk, preferring a clean
 * word or newline boundary so the next chunk doesn't start mid-word.
 */
const getOverlapTail = (text, overlap) => {
  if (overlap <= 0 || !text) {
    return "";
  }

  if (text.length <= overlap) {
    return text;
  }

  const slice = text.slice(text.length - overlap);
  const boundaryMatch = slice.search(/\s+/);

  if (boundaryMatch > 0 && boundaryMatch < slice.length - 1) {
    const trimmedTail = slice.slice(boundaryMatch).trim();
    if (trimmedTail.length > 0) {
      return trimmedTail;
    }
  }

  return slice.trim();
};

/**
 * Hard-split a single segment that exceeds chunkSize, preferring whitespace
 * breaks near the end of each window.
 */
const hardSplit = (segment, chunkSize, overlap) => {
  const pieces = [];
  const stepMin = Math.max(1, chunkSize - overlap);
  let start = 0;

  while (start < segment.length) {
    const remaining = segment.length - start;
    if (remaining <= chunkSize) {
      const tail = segment.slice(start).trim();
      if (tail) {
        pieces.push(tail);
      }
      break;
    }

    let end = start + chunkSize;
    const window = segment.slice(start, end);
    const lastSpace = Math.max(
      window.lastIndexOf("\n"),
      window.lastIndexOf(" ")
    );

    // Only snap back to whitespace if it keeps a meaningful chunk
    if (lastSpace > Math.floor(chunkSize * 0.5)) {
      end = start + lastSpace;
    }

    const piece = segment.slice(start, end).trim();
    if (piece) {
      pieces.push(piece);
    }

    const nextStart = Math.max(start + 1, end - overlap);
    // Guarantee forward progress even if overlap + snap-back collides
    start = nextStart <= start ? start + stepMin : nextStart;
  }

  return pieces;
};

/**
 * Split an oversized paragraph on sentence boundaries when possible,
 * falling back to hardSplit for oversized single sentences/blocks.
 */
const splitOversizedParagraph = (paragraph, chunkSize, overlap) => {
  const sentences = paragraph
    .split(/(?<=[.!?])\s+(?=[A-Z0-9(\[`$])/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return hardSplit(paragraph, chunkSize, overlap);
  }

  const units = [];
  for (const sentence of sentences) {
    if (sentence.length > chunkSize) {
      units.push(...hardSplit(sentence, chunkSize, overlap));
    } else {
      units.push(sentence);
    }
  }

  return units;
};

/**
 * Split text into ordered, overlapping chunks suitable for retrieval.
 *
 * Returns an array of:
 *   { chunkIndex: number, content: string, tokenEstimate: number }
 */
const chunkText = (text, options = {}) => {
  const cleaned = cleanText(text);
  if (!cleaned) {
    return [];
  }

  const { chunkSize, overlap } = normalizeOptions(options);

  if (cleaned.length <= chunkSize) {
    return [
      {
        chunkIndex: 0,
        content: cleaned,
        tokenEstimate: estimateTokens(cleaned),
      },
    ];
  }

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units = [];
  for (const paragraph of paragraphs) {
    if (paragraph.length > chunkSize) {
      const splitUnits = splitOversizedParagraph(paragraph, chunkSize, overlap);
      for (const unit of splitUnits) {
        units.push({ text: unit, separator: " " });
      }
    } else {
      units.push({ text: paragraph, separator: "\n\n" });
    }
  }

  const rawChunks = [];
  let current = "";

  for (const unit of units) {
    if (!unit.text) continue;

    if (!current) {
      current = unit.text;
      continue;
    }

    const candidate = `${current}${unit.separator}${unit.text}`;
    if (candidate.length <= chunkSize) {
      current = candidate;
      continue;
    }

    rawChunks.push(current.trim());

    const tail = getOverlapTail(current, overlap);
    if (tail && tail.length + unit.separator.length + unit.text.length <= chunkSize) {
      current = `${tail}${unit.separator}${unit.text}`;
    } else {
      current = unit.text;
    }
  }

  if (current.trim()) {
    rawChunks.push(current.trim());
  }

  return rawChunks
    .filter((content) => content.length > 0)
    .map((content, index) => ({
      chunkIndex: index,
      content,
      tokenEstimate: estimateTokens(content),
    }));
};

module.exports = {
  cleanText,
  chunkText,
  estimateTokens,
};
