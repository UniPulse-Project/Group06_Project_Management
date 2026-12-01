import multer from "multer";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// The uploads directory is gitignored, so a fresh clone (e.g. a Render deploy)
// does not contain it. Create it on startup so uploads never fail with ENOENT.
const uploadDir = path.join(__dirname, "../../uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const allowedExtensions = /^(jpeg|jpg|png|gif|webp)$/;

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase().replace(".", "");
  const mimeSubtype = file.mimetype.split("/")[1];
  if (allowedExtensions.test(ext) && allowedExtensions.test(mimeSubtype)) {
    cb(null, true);
  } else {
    const err = new Error("Only image files (jpg, png, gif, webp) are allowed");
    err.statusCode = 400;
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

export default upload;
