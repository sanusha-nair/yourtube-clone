
import multer from "multer";

const allowedTypes = new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime",
]);

const meetingRecordingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 90 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
  console.log("Recording MIME type:", file.mimetype);
  console.log("Recording filename:", file.originalname);

  const mimeType = file.mimetype.split(";")[0].toLowerCase();

  if (allowedTypes.has(mimeType)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported recording type: ${file.mimetype}`));
  }
},
});

export default meetingRecordingUpload;
