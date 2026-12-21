const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");
const protect = require("../middleware/authMiddleware");

const {
  uploadFile,
    getFiles,
} = require("../controllers/uploadController");

router.post(
  "/",
  protect,
  upload.single("file"),
  uploadFile
);
router.get("/:chatId", protect, getFiles);
module.exports = router;