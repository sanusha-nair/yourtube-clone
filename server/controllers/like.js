
import video from "../Modals/video.js";
import like from "../Modals/like.js";

export const handlelike = async (req, res) => {
  const { userId, reaction } = req.body;
  const { videoId } = req.params;

  try {
    if (!["like", "dislike"].includes(reaction)) {
      return res.status(400).json({ message: "Invalid reaction" });
    }

    const existing = await like.findOne({
      viewer: userId,
      videoid: videoId,
    });

    if (existing) {
      if (existing.reaction === reaction) {
        await like.findByIdAndDelete(existing._id);

        if (reaction === "like") {
          await video.findByIdAndUpdate(videoId, {
            $inc: { Like: -1 },
          });
        } else {
          await video.findByIdAndUpdate(videoId, {
            $inc: { Dislike: -1 },
          });
        }

        return res.status(200).json({ reaction: null });
      }

      existing.reaction = reaction;
      await existing.save();

      if (reaction === "like") {
        await video.findByIdAndUpdate(videoId, {
          $inc: { Like: 1, Dislike: -1 },
        });
      } else {
        await video.findByIdAndUpdate(videoId, {
          $inc: { Like: -1, Dislike: 1 },
        });
      }

      return res.status(200).json({ reaction });
    }

    await like.create({
      viewer: userId,
      videoid: videoId,
      reaction,
    });

    if (reaction === "like") {
      await video.findByIdAndUpdate(videoId, {
        $inc: { Like: 1 },
      });
    } else {
      await video.findByIdAndUpdate(videoId, {
        $inc: { Dislike: 1 },
      });
    }

    return res.status(200).json({ reaction });
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallLikedVideo = async (req, res) => {
  const { userId } = req.params;

  try {
    const likevideo = await like
      .find({ viewer: userId, reaction: "like" })
      .populate({
        path: "videoid",
        model: "videofiles",
      })
      .exec();

    return res.status(200).json(likevideo);
  } catch (error) {
    console.error(" error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};
