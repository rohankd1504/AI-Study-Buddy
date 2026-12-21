const fs = require("fs-extra");

const SIGNATURES = {
  ".pdf": [Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d])], // %PDF-
  ".png": [
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  ],
  ".jpg": [Buffer.from([0xff, 0xd8, 0xff])],
  ".jpeg": [Buffer.from([0xff, 0xd8, 0xff])],
  ".docx": [
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from([0x50, 0x4b, 0x05, 0x06]),
    Buffer.from([0x50, 0x4b, 0x07, 0x08]),
  ],
  ".pptx": [
    Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    Buffer.from([0x50, 0x4b, 0x05, 0x06]),
    Buffer.from([0x50, 0x4b, 0x07, 0x08]),
  ],
};

const readHeaderBytes = async (filePath, length = 8) => {
  const fd = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await fs.read(fd, buffer, 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await fs.close(fd);
  }
};

const validateFileSignature = async (filePath, extension) => {
  const allowedSignatures = SIGNATURES[extension];

  if (!allowedSignatures) {
    return { valid: false, reason: "Unsupported file type." };
  }

  let header;
  try {
    header = await readHeaderBytes(filePath, 8);
  } catch {
    return { valid: false, reason: "Unable to read uploaded file." };
  }

  const matches = allowedSignatures.some(
    (sig) => header.length >= sig.length && header.subarray(0, sig.length).equals(sig)
  );

  if (!matches) {
    return {
      valid: false,
      reason: "File content does not match the declared file type.",
    };
  }

  return { valid: true };
};

module.exports = {
  validateFileSignature,
};
