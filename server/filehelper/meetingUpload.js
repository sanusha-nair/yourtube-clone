
import multer from "multer";

const allowedTypes = new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 90 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const mimeType = file.mimetype.split(";")[0];

    if (allowedTypes.has(mimeType)) {
      cb(null, true);
    } else {
      cb(new Error("Only WebM and MP4 recordings are supported."));
    }
  },
});

export default upload;
