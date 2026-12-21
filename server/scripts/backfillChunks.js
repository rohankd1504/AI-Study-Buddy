const path = require("path");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

const File = require("../models/File");
const DocumentChunk = require("../models/DocumentChunk");
const { cleanText, chunkText } = require("../utils/textChunker");

const formatSafeError = (error) => {
  const name = error?.name || "Error";
  const codePart = error?.code ? ` [${error.code}]` : "";
  const safeMessage = String(error?.message || "")
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, "mongodb$1://[REDACTED]@")
    .replace(/:\/\/[^@\s]+@/g, "://[REDACTED]@");

  const stackLines =
    typeof error?.stack === "string"
      ? error.stack.split("\n").map((line) => line.trim())
      : [];
  const locationLine =
    stackLines.find((line) => line.startsWith("at ") && line.includes(__dirname)) ||
    stackLines.find((line) => line.startsWith("at ")) ||
    "";

  const parts = [`${name}${codePart}`];
  if (safeMessage) parts.push(`- ${safeMessage}`);
  if (locationLine) parts.push(`(${locationLine})`);
  return parts.join(" ");
};

const isDuplicateKeyError = (error) => {
  if (!error) return false;
  if (error.code === 11000) return true;
  if (Array.isArray(error.writeErrors)) {
    return error.writeErrors.some((err) => err && err.code === 11000);
  }
  return false;
};

const runBackfill = async ({
  execute = false,
  FileModel = File,
  DocumentChunkModel = DocumentChunk,
  logger = console,
} = {}) => {
  const stats = {
    mode: execute ? "EXECUTE" : "DRY-RUN",
    totalPdfFiles: 0,
    alreadyIndexedFiles: 0,
    filesRequiringIndexing: 0,
    emptyTextFiles: 0,
    chunksPlanned: 0,
    chunksInserted: 0,
    failedFiles: 0,
  };

  const cursor = FileModel.find({
    fileType: { $regex: /^\.pdf$/i },
  })
    .select("_id chat user originalName fileType extractedText")
    .lean()
    .cursor();

  for await (const file of cursor) {
    stats.totalPdfFiles += 1;

    try {
      if (!file.chat || !file.user) {
        stats.failedFiles += 1;
        logger.error(
          `Skipped file ${file._id}: missing chat or user association`
        );
        continue;
      }

      const existingChunk = await DocumentChunkModel.exists({
        file: file._id,
        chat: file.chat,
        user: file.user,
      });

      if (existingChunk) {
        stats.alreadyIndexedFiles += 1;
        continue;
      }

      const cleanedText = cleanText(file.extractedText);
      if (!cleanedText) {
        stats.emptyTextFiles += 1;
        continue;
      }

      const generatedChunks = chunkText(cleanedText);
      if (generatedChunks.length === 0) {
        stats.emptyTextFiles += 1;
        continue;
      }

      stats.filesRequiringIndexing += 1;
      stats.chunksPlanned += generatedChunks.length;

      if (!execute) {
        continue;
      }

      const chunkDocs = generatedChunks.map((chunk) => ({
        chat: file.chat,
        user: file.user,
        file: file._id,
        fileName: file.originalName || "uploaded.pdf",
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        tokenEstimate: chunk.tokenEstimate,
      }));

      await DocumentChunkModel.insertMany(chunkDocs, { ordered: true });
      stats.chunksInserted += chunkDocs.length;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        // Idempotent handling: another process already created chunks for this file
        stats.alreadyIndexedFiles += 1;
        stats.filesRequiringIndexing = Math.max(
          0,
          stats.filesRequiringIndexing - 1
        );
        stats.chunksPlanned = Math.max(0, stats.chunksPlanned);
        continue;
      }

      stats.failedFiles += 1;
      logger.error(
        `Failed to process file ${file._id}: ${error?.name || "Error"}`
      );
    }
  }

  logger.log("\n=== Backfill Summary ===");
  logger.log(`Mode:                    ${stats.mode}`);
  logger.log(`Total PDF files found:   ${stats.totalPdfFiles}`);
  logger.log(`Already indexed files:   ${stats.alreadyIndexedFiles}`);
  logger.log(`Files requiring indexing:${stats.filesRequiringIndexing}`);
  logger.log(`Empty-text files:        ${stats.emptyTextFiles}`);
  logger.log(`Chunks planned:          ${stats.chunksPlanned}`);
  logger.log(`Chunks inserted:         ${stats.chunksInserted}`);
  logger.log(`Failed files:            ${stats.failedFiles}`);
  logger.log("========================\n");

  return stats;
};

const main = async () => {
  dotenv.config({ path: path.join(__dirname, "..", ".env") });

  const execute = process.argv.includes("--execute");

  if (
    typeof process.env.MONGODB_URI !== "string" ||
    process.env.MONGODB_URI.trim() === ""
  ) {
    console.error(
      "Backfill aborted: missing required environment variable: MONGODB_URI"
    );
    process.exit(1);
  }

  let exitCode = 0;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const stats = await runBackfill({ execute });
    if (stats.failedFiles > 0) {
      exitCode = 1;
    }
  } catch (error) {
    console.error(`Backfill failed: ${formatSafeError(error)}`);
    exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }

  process.exit(exitCode);
};

if (require.main === module) {
  main();
}

module.exports = {
  runBackfill,
};
