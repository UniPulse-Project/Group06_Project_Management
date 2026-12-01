import { Router } from "express";
import fs from "fs/promises";
import upload from "../../middlewares/uploadMiddleware.js";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { error } from "../../utils/response.js";

const router = Router();

const isAllowedImage = (header) => {
  const png = header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const gif = header.subarray(0, 4).toString("ascii") === "GIF8";
  const webp = header.subarray(0, 4).toString("ascii") === "RIFF"
    && header.subarray(8, 12).toString("ascii") === "WEBP";
  return png || jpeg || gif || webp;
};

router.post("/", authenticate, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return error(res, "No file uploaded", 400);
  }

  try {
    const handle = await fs.open(req.file.path, "r");
    const header = Buffer.alloc(12);
    await handle.read(header, 0, header.length, 0);
    await handle.close();

    if (!isAllowedImage(header)) {
      await fs.unlink(req.file.path);
      return error(res, "Uploaded file is not a valid image", 400);
    }
  } catch {
    await fs.unlink(req.file.path).catch(() => {});
    return error(res, "Could not validate uploaded file", 400);
  }

  const url = `/uploads/${req.file.filename}`;
  res.json({ success: true, url });
});

export default router;
