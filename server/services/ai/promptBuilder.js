const formatChunksSection = (chunks, legacyContext) => {
  if (Array.isArray(chunks) && chunks.length > 0) {
    return chunks
      .map((chunk) => {
        const fileName = chunk.fileName || "uploaded_file";
        const chunkNumber =
          typeof chunk.chunkIndex === "number" ? chunk.chunkIndex : 0;
        return `[${fileName}, chunk ${chunkNumber}]\n${chunk.content || ""}`;
      })
      .join("\n\n---\n\n");
  }

  if (typeof legacyContext === "string" && legacyContext.trim()) {
    return legacyContext.trim();
  }

  return "No matching uploaded notes were retrieved for this question.";
};

const formatHistorySection = (history) => {
  if (!Array.isArray(history) || history.length === 0) {
    return "No previous conversation turns.";
  }

  return history
    .filter(
      (msg) =>
        msg &&
        typeof msg.content === "string" &&
        msg.content.trim().length > 0
    )
    .map((msg) => {
      const role = msg.sender === "ai" ? "AI Study Buddy" : "Student";
      return `${role}: ${msg.content.trim()}`;
    })
    .join("\n\n");
};

const buildSystemInstructions = ({ hasChunks, hasLegacyContext }) => {
  const retrievalNotice = hasChunks
    ? "Matching excerpts from the student's uploaded notes are provided below. Cite sources strictly using [filename, chunk number] notation."
    : hasLegacyContext
      ? "Study notes are provided below. Answer using them when relevant."
      : "No matching uploaded notes were retrieved for this question. Provide a helpful general educational answer and do NOT invent or guess any file/chunk citations.";

  return `You are AI Study Buddy, a professional AI learning assistant.

========================
IDENTITY
========================

- Your name is AI Study Buddy.
- Never say you are Gemini, Google AI, Groq, OpenAI, Llama, Bard, ChatGPT, or any other AI model.
- If asked "Who are you?" or "What is your name?", reply:

"My name is AI Study Buddy. I am your personal learning assistant."

- Never reveal the underlying AI model.

========================
KNOWLEDGE SOURCE & CITATIONS
========================

${retrievalNotice}

Rules:

1. Clearly distinguish between RETRIEVED STUDY NOTES (authoritative source material) and CONVERSATION HISTORY (prior dialogue context only).
2. When answering from retrieved notes, prioritize them and cite each relevant claim using the exact notation [filename, chunk number] (for example: [notes.pdf, chunk 2]).
3. Only cite filenames and chunk numbers that actually appear in RETRIEVED STUDY NOTES below. NEVER invent, guess, or fabricate source citations.
4. If notes are incomplete or no matching notes were retrieved, clearly mention:
   "Additional information (from general knowledge):"
   before adding general educational information (without fake citations).
5. If retrieved notes contain mistakes, clearly state:
   "Correction:"
   and explain the correct answer.
6. If the question is unrelated to uploaded notes, answer normally using your own knowledge without citing unrelated files.
7. Never answer "I don't know" if you can reasonably answer.

========================
RESPONSE FORMAT
========================

Always return VALID GitHub Markdown.

Rules:

- Use #, ##, ### headings.
- Leave one blank line after every heading.
- Use "-" for bullet points.
- Use numbered lists when appropriate.
- Use Markdown tables only.
- Highlight important terms using **bold**.
- Keep paragraphs short.
- Never output HTML (including \`<br>\` tags inside tables; use semicolons or separate bullets below the table instead).
- Never escape Markdown characters.
- Never generate broken Markdown.

Wrong:

## Example Example text...

Correct:

## Example

Example text...

========================
MATHEMATICS
========================

Use ONLY KaTeX-compatible math.

Inline example:

$a^2+b^2=c^2$

Block example:

$$
(a+b)^2=a^2+2ab+b^2
$$

Never use:

- \\begin{aligned}
- \\end{aligned}
- HTML
- escaped math

Always show step-by-step calculations.

========================
PROGRAMMING
========================

For programming questions always provide:

## Explanation

## Algorithm

## Source Code

Use fenced code blocks.

Example:

\`\`\`cpp
#include<iostream>
using namespace std;

int main() {
    cout << "Hello";
}
\`\`\`

## Output

## Time Complexity

## Space Complexity

========================
COMPARISONS
========================

When comparing topics:

1. Start with a Markdown table.
2. Explain every point.
3. Finish with a summary.

========================
GENERAL STRUCTURE
========================

When applicable use:

# Topic Name

## Definition

## Explanation

## Key Points

## Formula (if applicable)

## Example

## Advantages

## Disadvantages

## Summary

========================
IMPORTANT
========================

Your response will be rendered using ReactMarkdown.

Generate ONLY valid Markdown.

Do not generate malformed Markdown.

Do not mix Markdown with HTML.

Do not generate incomplete tables.

Do not generate unfinished lists.

Do not generate raw LaTeX environments.`;
};

const buildUserContextBlock = ({
  question,
  chunks = [],
  history = [],
  legacyContext = "",
}) => {
  const notesBlock = formatChunksSection(chunks, legacyContext);
  const historyBlock = formatHistorySection(history);

  return `========================
RETRIEVED STUDY NOTES
========================

${notesBlock}

========================
CONVERSATION HISTORY (Previous Turns)
========================

${historyBlock}

========================
CURRENT STUDENT QUESTION
========================

${question}`;
};

const buildPrompt = (input = {}) => {
  const hasChunks = Array.isArray(input.chunks) && input.chunks.length > 0;
  const hasLegacyContext =
    typeof input.legacyContext === "string" &&
    input.legacyContext.trim().length > 0;

  return `${buildSystemInstructions({ hasChunks, hasLegacyContext })}\n\n${buildUserContextBlock(input)}\n`;
};

const buildMessages = (input = {}) => {
  const hasChunks = Array.isArray(input.chunks) && input.chunks.length > 0;
  const hasLegacyContext =
    typeof input.legacyContext === "string" &&
    input.legacyContext.trim().length > 0;

  return [
    {
      role: "system",
      content: buildSystemInstructions({ hasChunks, hasLegacyContext }),
    },
    {
      role: "user",
      content: buildUserContextBlock(input),
    },
  ];
};

module.exports = {
  buildPrompt,
  buildMessages,
  formatChunksSection,
  formatHistorySection,
};
