
import video from "../Modals/video.js";
import history from "../Modals/history.js";
import { syncSubscription } from "./subscription.js";
import cloudinary from "../cloudinary.js";
export const handlehistory = async (req, res) => {
  const userId = req.user._id;
  const { videoId } = req.params;

  try {
    const user = await syncSubscription(userId);
    const selectedVideo = await video.findById(videoId);

    if (!selectedVideo) {
      return res.status(404).json({ message: "Video not found" });
    }

    if (selectedVideo.isPremium && user.subscriptionPlan === "Free") {
      return res.status(403).json({ message: "Premium membership required" });
    }

    await history.create({ viewer: userId, videoid: videoId });
    await video.findByIdAndUpdate(videoId, { $inc: { views: 1 } });

    return res.status(200).json({ history: true });
  } catch (error) {
    console.error("History error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const handleview = async (req, res) => {
  const { videoId } = req.params;

  try {
    const user = await syncSubscription(req.user._id);
    const selectedVideo = await video.findById(videoId);

    if (!selectedVideo) {
      return res.status(404).json({ message: "Video not found" });
    }

    if (selectedVideo.isPremium && user.subscriptionPlan === "Free") {
      return res.status(403).json({ message: "Premium membership required" });
    }

    await video.findByIdAndUpdate(videoId, { $inc: { views: 1 } });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("View error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallhistoryVideo = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await syncSubscription(userId);

    const filter = user.subscriptionPlan === "Free"
      ? { isPremium: false }
      : {};

    const historyvideo = await history
      .find({ viewer: userId })
      .populate({
        path: "videoid",
        model: "videofiles",
        match: filter,
      })
      .exec();

    const videos = historyvideo
  .filter((item) => item.videoid !== null)
  .map((item) => {
    const data = item.toObject();

    if (
      data.videoid.isPremium &&
      data.videoid.deliveryType === "authenticated"
    ) {
      data.videoid.filepath = cloudinary.url(data.videoid.publicId, {
        resource_type: "video",
        type: "authenticated",
        format: "mp4",
        secure: true,
        sign_url: true,
      });
    }

    return data;
  });

return res.status(200).json(videos);
  } catch (error) {
    console.error("History retrieval error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const saveWatchProgress = async (req, res) => {
  try {
    const userId = req.user._id;
    const { videoId } = req.params;
    const { currentTime, duration } = req.body;

    const position = Number(currentTime);
    const totalDuration = Number(duration);

    if (
      !Number.isFinite(position) ||
      !Number.isFinite(totalDuration) ||
      position < 0 ||
      totalDuration <= 0
    ) {
      return res.status(400).json({ message: "Invalid playback progress" });
    }

    const safePosition = Math.min(position, totalDuration);
    const watchPercentage = Math.min(
      100,
      (safePosition / totalDuration) * 100
    );

    const completionThreshold = Number(
      process.env.VIDEO_COMPLETION_PERCENTAGE || 90
    );

    const savedHistory = await history.findOneAndUpdate(
      { viewer: userId, videoid: videoId },
      {
        $set: {
          currentTime: safePosition,
          duration: totalDuration,
          watchPercentage,
          completed: watchPercentage >= completionThreshold,
          lastWatchedAt: new Date(),
        },
        $setOnInsert: {
          likedon: new Date(),
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      success: true,
      progress: savedHistory,
    });
  } catch (error) {
    console.error("Save watch progress error:", error);
    return res.status(500).json({ message: "Unable to save watch progress" });
  }
};

export const getWatchProgress = async (req, res) => {
  try {
    const progress = await history.findOne({
      viewer: req.user._id,
      videoid: req.params.videoId,
    });

    return res.status(200).json({
      success: true,
      progress,
    });
  } catch (error) {
    console.error("Get watch progress error:", error);
    return res.status(500).json({ message: "Unable to retrieve watch progress" });
  }
};
