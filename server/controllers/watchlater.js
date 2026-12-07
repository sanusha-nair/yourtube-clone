import watchlater from "../Modals/watchlater.js";
import { syncSubscription } from "./subscription.js";
import cloudinary from "../cloudinary.js";
export const handlewatchlater = async (req, res) => {
  const userId = req.user._id;
  const { videoId } = req.params;
  try {
    const exisitingwatchlater = await watchlater.findOne({
      viewer: userId,
      videoid: videoId,
    });
    if (exisitingwatchlater) {
      await watchlater.findByIdAndDelete(exisitingwatchlater._id);
      return res.status(200).json({ watchlater: false });
    } else {
      await watchlater.create({ viewer: userId, videoid: videoId });
      return res.status(200).json({ watchlater: true });
    }
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallwatchlater = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await syncSubscription(userId);

    const filter = user.subscriptionPlan === "Free"
      ? { isPremium: false }
      : {};

    const watchlatervideo = await watchlater
      .find({ viewer: userId })
      .populate({
        path: "videoid",
        model: "videofiles",
        match: filter,
      })
      .exec();

    const accessibleVideos = watchlatervideo.filter(
      (item) => item.videoid !== null
    );

    const videos = accessibleVideos.map((item) => {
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
    console.error("Watch later error:", error);
    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};