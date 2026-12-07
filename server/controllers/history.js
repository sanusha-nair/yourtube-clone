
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
