
import video from "../Modals/video.js";
import cloudinary from "../cloudinary.js";
import { Readable } from "node:stream";

export const uploadvideo = async (req, res) => {
  if (!req.file) {
    return res.status(404).json({ message: "Please upload an MP4 video file only" });
  }

  try {
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          folder: "yourtube",
        },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      );

      Readable.from(req.file.buffer).pipe(stream);
    });

    const file = new video({
      videotitle: req.body.videotitle,
      filename: req.file.originalname,
      filepath: uploaded.secure_url,
      filetype: req.file.mimetype,
      filesize: String(req.file.size),
      videochanel: req.body.videochanel,
      uploader: req.body.uploader,
    });

    await file.save();

    return res.status(201).json("file uploaded successfully");
  } catch (error) {
    console.error("Upload error:", error);
    return res.status(500).json({ message: "Video upload failed" });
  }
};

export const getallvideo = async (req, res) => {
  try {
    const files = await video.find();
    return res.status(200).send(files);
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};
