
import comment from "../Modals/comment.js";
import mongoose from "mongoose";

const normalizeText = (text) => {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
};


const checkSpam = (text) => {
  const repeatedCharacters = /(.)\1{7,}/i;
  const links = text.match(/https?:\/\/|www\./gi) || [];

  const profanityWords = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "motherfucker",
  "dick",
  "cunt",
];
  const words = text.toLowerCase().match(/[a-z]+/g) || [];

  if (repeatedCharacters.test(text)) {
    return "Comment contains excessive repeated characters";
  }

  if (links.length > 2) {
    return "Comment contains too many links";
  }

  if (words.some((word) => profanityWords.includes(word))) {
    return "Comment contains inappropriate language";
  }

  return null;
};


export const postcomment = async (req, res) => {
  const commentdata = req.body;

  try {
    const { userid, videoid, commentbody } = commentdata;

    if (
      !mongoose.Types.ObjectId.isValid(userid) ||
      !mongoose.Types.ObjectId.isValid(videoid)
    ) {
      return res.status(400).json({ message: "Invalid user or video ID" });
    }

    if (!commentbody || !commentbody.trim()) {
      return res.status(400).json({ message: "Comment cannot be empty" });
    }

    const text = commentbody.trim();

    if (text.length > 1000) {
      return res.status(400).json({
        message: "Comment cannot exceed 1000 characters",
      });
    }

    const spamMessage = checkSpam(text);

    if (spamMessage) {
      return res.status(400).json({ message: spamMessage });
    }

    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);

    const recentComments = await comment.countDocuments({
      userid,
      commentedon: { $gte: oneMinuteAgo },
    });

    if (recentComments >= 5) {
      return res.status(429).json({
        message: "You are commenting too quickly. Please wait a minute.",
      });
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const previousComments = await comment
      .find({
        userid,
        videoid,
        commentedon: { $gte: tenMinutesAgo },
      })
      .select("commentbody");

    const normalizedComment = normalizeText(text);

    const isDuplicate = previousComments.some(
      (item) => normalizeText(item.commentbody) === normalizedComment
    );

    if (isDuplicate) {
      return res.status(409).json({
        message: "You have already posted this comment recently",
      });
    }

    const newComment = new comment({
      ...commentdata,
      commentbody: text,
    });

    await newComment.save();

    return res.status(200).json({ comment: true });
  } catch (error) {
    console.error("Error posting comment:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getallcomment = async (req, res) => {
  const { videoid } = req.params;

  try {
    const commentvideo = await comment
      .find({
        videoid: videoid,
        moderationStatus: { $ne: "removed" },
      })
      .populate("userid", "name image location")
      .sort({ commentedon: -1 });

    return res.status(200).json(commentvideo);
  } catch (error) {
    console.error("Error loading comments:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const deletecomment = async (req, res) => {
  const { id } = req.params;
  const { userid } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(userid)
  ) {
    return res.status(400).json({ message: "Invalid ID" });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (existingComment.userid.toString() !== userid) {
      return res.status(403).json({
        message: "You cannot delete this comment",
      });
    }

    const commentAge =
      Date.now() - new Date(existingComment.commentedon).getTime();

    if (commentAge > 15 * 60 * 1000) {
      return res.status(403).json({
        message: "Deleting is allowed only within 15 minutes",
      });
    }

    await comment.findByIdAndDelete(id);

    return res.status(200).json({ comment: true });
  } catch (error) {
    console.error("Error deleting comment:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};


export const editcomment = async (req, res) => {
  const { id } = req.params;
  const { commentbody, userid } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(userid)
  ) {
    return res.status(400).json({ message: "Invalid ID" });
  }

  if (!commentbody || !commentbody.trim()) {
    return res.status(400).json({ message: "Comment cannot be empty" });
  }

  const text = commentbody.trim();

  if (text.length > 1000) {
    return res.status(400).json({
      message: "Comment cannot exceed 1000 characters",
    });
  }

  const spamMessage = checkSpam(text);

  if (spamMessage) {
    return res.status(400).json({ message: spamMessage });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (existingComment.userid.toString() !== userid) {
      return res.status(403).json({
        message: "You cannot edit this comment",
      });
    }

    const commentAge =
      Date.now() - new Date(existingComment.commentedon).getTime();

    if (commentAge > 15 * 60 * 1000) {
      return res.status(403).json({
        message: "Editing is allowed only within 15 minutes",
      });
    }

    existingComment.editHistory.push({
      previousText: existingComment.commentbody,
      editedAt: new Date(),
    });

    existingComment.commentbody = text;
    existingComment.isEdited = true;

    await existingComment.save();

    return res.status(200).json(existingComment);
  } catch (error) {
    console.error("Error editing comment:", error);
    return res.status(500).json({
      message: "Something went wrong",
    });
  }
};

export const toggleReaction = async (req, res) => {
  const { id } = req.params;
  const { userid, reaction } = req.body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(userid)
  ) {
    return res.status(400).json({ message: "Invalid ID" });
  }

  if (reaction !== "like" && reaction !== "dislike") {
    return res.status(400).json({ message: "Invalid reaction" });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const hasLiked = existingComment.likes.some(
      (userId) => userId.toString() === userid
    );

    const hasDisliked = existingComment.dislikes.some(
      (userId) => userId.toString() === userid
    );

    if (reaction === "like") {
      existingComment.dislikes.pull(userid);

      if (hasLiked) {
        existingComment.likes.pull(userid);
      } else {
        existingComment.likes.push(userid);
      }
    } else {
      existingComment.likes.pull(userid);

      if (hasDisliked) {
        existingComment.dislikes.pull(userid);
      } else {
        existingComment.dislikes.push(userid);
      }
    }

    await existingComment.save();

    return res.status(200).json({
      likes: existingComment.likes,
      dislikes: existingComment.dislikes,
    });
  } catch (error) {
    console.error("Error updating reaction:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const translateComment = async (req, res) => {
  const { id } = req.params;
  const { targetLanguage } = req.body;

  const languages = {
    English: "en",
    Hindi: "hi",
    Tamil: "ta",
    Telugu: "te",
    Malayalam: "ml",
    Kannada: "kn",
    Bengali: "bn",
    Marathi: "mr",
    Spanish: "es",
    French: "fr",
    German: "de",
    Arabic: "ar",
    Japanese: "ja",
  };

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: "Invalid comment ID" });
  }

  const targetCode = languages[targetLanguage];

  if (!targetCode) {
    return res.status(400).json({ message: "Unsupported language" });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const cachedTranslation = existingComment.translations.get(targetLanguage);

    if (cachedTranslation) {
      return res.status(200).json({
        translatedText: cachedTranslation,
        targetLanguage,
      });
    }

    const params = new URLSearchParams({
      q: existingComment.commentbody,
      langpair: `autodetect|${targetCode}`,
    });

    const response = await fetch(
      `https://api.mymemory.translated.net/get?${params.toString()}`
    );

    if (!response.ok) {
      return res.status(502).json({
        message: "Translation service unavailable",
      });
    }

    const data = await response.json();

    if (data.responseStatus !== 200 || !data.responseData?.translatedText) {
      return res.status(502).json({ message: "Translation failed" });
    }

    const translatedText = data.responseData.translatedText;

    existingComment.translations.set(targetLanguage, translatedText);
    await existingComment.save();

    return res.status(200).json({
      translatedText,
      targetLanguage,
    });
  } catch (error) {
    console.error("Translation error:", error);
    return res.status(500).json({ message: "Unable to translate comment" });
  }
};

export const reportComment = async (req, res) => {
  const { id } = req.params;
  const { userid, reason, details } = req.body;

  const validReasons = [
    "Spam",
    "Harassment",
    "Hate speech",
    "Inappropriate content",
    "Misinformation",
    "Other",
  ];

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(userid)
  ) {
    return res.status(400).json({ message: "Invalid ID" });
  }

  if (!validReasons.includes(reason)) {
    return res.status(400).json({ message: "Invalid report reason" });
  }

  if (details && details.length > 500) {
    return res.status(400).json({
      message: "Report details cannot exceed 500 characters",
    });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const alreadyReported = existingComment.reports.some(
      (report) => report.reportedBy.toString() === userid
    );

    if (alreadyReported) {
      return res.status(409).json({
        message: "You have already reported this comment",
      });
    }

    existingComment.reports.push({
      reportedBy: userid,
      reason,
      details: details || "",
    });

    existingComment.moderationStatus = "flagged";

    await existingComment.save();

    return res.status(200).json({
      message: "Comment reported successfully",
    });
  } catch (error) {
    console.error("Error reporting comment:", error);
    return res.status(500).json({
      message: "Unable to report comment",
    });
  }
};

export const getReportedComments = async (req, res) => {
  try {
    const reportedComments = await comment
      .find({ "reports.0": { $exists: true } })
      .populate("userid", "name image")
      .populate("reports.reportedBy", "name image")
      .sort({ "reports.reportedAt": -1 });

    const pendingComments = reportedComments.filter((item) =>
      item.reports.some((report) => report.reviewStatus === "pending")
    );

    return res.status(200).json(pendingComments);
  } catch (error) {
    console.error("Error fetching reported comments:", error);
    return res.status(500).json({
      message: "Unable to fetch reported comments",
    });
  }
};


export const updateReportStatus = async (req, res) => {
  const { id, reportId } = req.params;
  const { status } = req.body;

  const validStatuses = ["reviewed", "actioned", "dismissed"];

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(reportId)
  ) {
    return res.status(400).json({ message: "Invalid ID" });
  }

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: "Invalid report status" });
  }

  try {
    const existingComment = await comment.findById(id);

    if (!existingComment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const report = existingComment.reports.id(reportId);

    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    const previousStatus = report.reviewStatus;

    report.reviewStatus = status;

    if (status === "actioned") {
      existingComment.moderationStatus = "removed";
    } else if (status === "dismissed") {
      const hasPendingReports = existingComment.reports.some(
        (item) => item.reviewStatus === "pending"
      );

      if (!hasPendingReports) {
        existingComment.moderationStatus = "visible";
      }
    }

    existingComment.moderationLogs.push({
      reportId: report._id,
      action: status,
      adminId: null,
      previousStatus,
      newStatus: existingComment.moderationStatus,
      actionAt: new Date(),
    });

    await existingComment.save();

    return res.status(200).json({
      message: "Report status updated successfully",
      status,
    });
  } catch (error) {
    console.error("Error updating report status:", error);
    return res.status(500).json({
      message: "Unable to update report status",
    });
  }
};

export const getModerationLogs = async (req, res) => {
  try {
    const comments = await comment
      .find({ "moderationLogs.0": { $exists: true } })
      .populate("userid", "name image")
      .populate("moderationLogs.adminId", "name")
      .sort({ updatedAt: -1 });

    const logs = [];

    comments.forEach((item) => {
      item.moderationLogs.forEach((log) => {
        logs.push({
          commentId: item._id,
          commentbody: item.commentbody,
          commentOwner: item.userid?.name || "Unknown",
          reportId: log.reportId,
          action: log.action,
          admin: log.adminId?.name || "Not assigned",
          previousStatus: log.previousStatus,
          newStatus: log.newStatus,
          actionAt: log.actionAt,
        });
      });
    });

    logs.sort(
      (a, b) =>
        new Date(b.actionAt).getTime() -
        new Date(a.actionAt).getTime()
    );

    return res.status(200).json(logs);
  } catch (error) {
    console.error("Error fetching moderation logs:", error);
    return res.status(500).json({
      message: "Unable to fetch moderation logs",
    });
  }
};
