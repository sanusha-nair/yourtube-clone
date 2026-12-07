
import video from "../Modals/video.js";
import like from "../Modals/like.js";
import { syncSubscription } from "./subscription.js";
import cloudinary from "../cloudinary.js";
export const handlelike = async (req, res) => {
  const userId = req.user._id;
  const { reaction } = req.body;
  const { videoId } = req.params;

  try {
    if (!["like", "dislike"].includes(reaction)) {
      return res.status(400).json({ message: "Invalid reaction" });
    }

    const user = await syncSubscription(userId);
    const selectedVideo = await video.findById(videoId);

    if (!selectedVideo) {
      return res.status(404).json({ message: "Video not found" });
    }

    if (selectedVideo.isPremium && user.subscriptionPlan === "Free") {
      return res.status(403).json({ message: "Premium membership required" });
    }

    const existing = await like.findOne({
      viewer: userId,
      videoid: videoId,
    });

    if (existing) {
      if (existing.reaction === reaction) {
        await like.findByIdAndDelete(existing._id);

        await video.findByIdAndUpdate(videoId, {
          $inc: reaction === "like"
            ? { Like: -1 }
            : { Dislike: -1 },
        });

        return res.status(200).json({ reaction: null });
      }

      const previousReaction = existing.reaction;
      existing.reaction = reaction;
      await existing.save();

      await video.findByIdAndUpdate(videoId, {
        $inc: reaction === "like"
          ? { Like: 1, Dislike: -1 }
          : { Like: -1, Dislike: 1 },
      });

      return res.status(200).json({ reaction });
    }

    await like.create({
      viewer: userId,
      videoid: videoId,
      reaction,
    });

    await video.findByIdAndUpdate(videoId, {
      $inc: reaction === "like"
        ? { Like: 1 }
        : { Dislike: 1 },
    });

    return res.status(200).json({ reaction });
  } catch (error) {
    console.error("Like error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallLikedVideo = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await syncSubscription(userId);

    const filter = user.subscriptionPlan === "Free"
      ? { isPremium: false }
      : {};

    const likevideo = await like
      .find({ viewer: userId, reaction: "like" })
      .populate({
        path: "videoid",
        model: "videofiles",
        match: filter,
      })
      .exec();

    const videos = likevideo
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
    console.error("Liked videos error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};
