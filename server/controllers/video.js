
import video from "../Modals/video.js";
import cloudinary from "../cloudinary.js";
import { Readable } from "node:stream";
import jwt from "jsonwebtoken";
import { syncSubscription } from "./subscription.js";

export const uploadvideo = async (req, res) => {
  if (!req.file) {
    return res.status(404).json({
      message: "Please upload an MP4 video file only",
    });
  }

  try {
    const isPremium = req.body.isPremium === "true";
    const deliveryType = isPremium ? "authenticated" : "upload";

    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          folder: "yourtube",
          type: deliveryType,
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
      publicId: uploaded.public_id,
      deliveryType,
      filetype: req.file.mimetype,
      filesize: String(req.file.size),
duration: uploaded.duration || 0,
videochanel: req.body.videochanel,
      uploader: req.body.uploader,
      isPremium,
    });

    await file.save();

    return res.status(201).json({
      message: "Video uploaded successfully",
      video: file,
    });
  } catch (error) {
    console.error("Upload error:", error);

    return res.status(500).json({
      message: "Video upload failed",
    });
  }
};

export const getallvideo = async (req, res) => {
  try {
    const user = await syncSubscription(req.user._id);

    const filter =
      user.subscriptionPlan === "Free"
        ? { isPremium: { $ne: true } }
        : {};

    const files = await video.find(filter);

    const videos = files.map((item) => {
      const videoData = item.toObject();

      const filepathMatch = item.filepath?.match(
        /\/video\/upload\/(?:v(\d+)\/)?(.+)\.[^/.]+$/
      );

      const publicId = item.publicId || filepathMatch?.[2];

      const version = filepathMatch?.[1]
        ? Number(filepathMatch[1])
        : undefined;

      if (publicId) {
        videoData.thumbnailUrl = cloudinary.url(publicId, {
          resource_type: "video",
          type: item.deliveryType || "upload",
          format: "jpg",
          secure: true,
          sign_url: item.deliveryType === "authenticated",
          transformation: [{ start_offset: "0" }],
          ...(version ? { version } : {}),
        });
      }

      if (
        !item.isPremium &&
        item.deliveryType === "upload" &&
        publicId
      ) {
        videoData.hlsUrl = cloudinary.url(publicId, {
          resource_type: "video",
          type: "upload",
          streaming_profile: "hd",
          format: "m3u8",
          secure: true,
          ...(version ? { version } : {}),
        });
      }

      if (item.isPremium && item.deliveryType === "authenticated") {
        const token = jwt.sign(
          {
            userId: req.user._id.toString(),
            videoId: item._id.toString(),
          },
          process.env.JWT_SECRET,
          { expiresIn: "15m" }
        );

        videoData.filepath = `/video/stream/${item._id}?token=${token}`;
      }

      return videoData;
    });

    return res.status(200).send(videos);
  } catch (error) {
    console.error("Error fetching videos:", error);

    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

export const streamPremiumVideo = async (req, res) => {
  try {
    const decoded = jwt.verify(
      req.query.token,
      process.env.JWT_SECRET
    );

    if (decoded.videoId !== req.params.videoId) {
      return res.status(403).json({
        message: "Invalid video access",
      });
    }

    const user = await syncSubscription(decoded.userId);

    if (
      user.subscriptionPlan === "Free" ||
      !user.subscriptionExpiryDate ||
      new Date(user.subscriptionExpiryDate) <= new Date()
    ) {
      return res.status(403).json({
        message: "An active membership is required",
      });
    }

    const selectedVideo = await video.findById(req.params.videoId);

    if (
      !selectedVideo ||
      !selectedVideo.isPremium ||
      selectedVideo.deliveryType !== "authenticated"
    ) {
      return res.status(404).json({
        message: "Video not found",
      });
    }

    const cloudinaryUrl = cloudinary.url(selectedVideo.publicId, {
      resource_type: "video",
      type: "authenticated",
      format: "mp4",
      secure: true,
      sign_url: true,
    });

    const headers = {};

    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(cloudinaryUrl, { headers });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(502).json({
        message: "Unable to retrieve video",
      });
    }

    res.status(upstream.status);

    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") || "video/mp4"
    );

    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, no-store");

    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");

    if (contentLength) {
      res.setHeader("Content-Length", contentLength);
    }

    if (contentRange) {
      res.setHeader("Content-Range", contentRange);
    }

    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    console.error("Premium video streaming error:", error);

    return res.status(401).json({
      message: "Video access token is invalid or expired",
    });
  }
};
