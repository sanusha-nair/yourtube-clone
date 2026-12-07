
import mongoose from "mongoose";
import users from "../Modals/Auth.js";
import video from "../Modals/video.js";
import download from "../Modals/download.js";
import downloadlock from "../Modals/downloadlock.js";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { syncSubscription } from "./subscription.js";
const downloadLimits = {
  Free: { daily: 1, monthly: 20 },
  Bronze: { daily: 5, monthly: 100 },
  Silver: { daily: 10, monthly: 200 },
  Gold: { daily: 20, monthly: 400 },
};

const getPeriodDates = (now) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const values = {};

  for (const part of parts) {
    values[part.type] = part.value;
  }

  const year = Number(values.year);
  const month = Number(values.month);
  const day = Number(values.day);

  const startOfDay = new Date(
    Date.UTC(year, month - 1, day) - 330 * 60 * 1000
  );

  const startOfMonth = new Date(
    Date.UTC(year, month - 1, 1) - 330 * 60 * 1000
  );

  return { startOfDay, startOfMonth };
};

const releaseQuota = async (
  userId,
  startOfDay,
  startOfMonth,
  session = null
) => {
  const options = session ? { session } : {};

  await users.updateOne(
    {
      _id: userId,
      dailyDownloadReset: startOfDay,
      dailyDownloadCount: { $gt: 0 },
    },
    {
      $inc: { dailyDownloadCount: -1 },
    },
    options
  );

  await users.updateOne(
    {
      _id: userId,
      monthlyDownloadReset: startOfMonth,
      monthlyDownloadCount: { $gt: 0 },
    },
    {
      $inc: { monthlyDownloadCount: -1 },
    },
    options
  );
};

const failDownloadAndReleaseQuota = async (
  recordId,
  userId,
  startOfDay,
  startOfMonth
) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const updated = await download.updateOne(
        {
          _id: recordId,
          status: "pending",
          quotaReserved: true,
        },
        {
          $set: {
            status: "failed",
            quotaReserved: false,
          },
        },
        { session }
      );

      if (updated.modifiedCount === 1) {
        await releaseQuota(
          userId,
          startOfDay,
          startOfMonth,
          session
        );
      }
    });
  } finally {
    await session.endSession();
  }
};

const recoverStalePendingDownloads = async (userId) => {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const staleDownloads = await download.find({
    userId,
    status: "pending",
    quotaReserved: true,
    createdAt: { $lt: oneHourAgo },
    quotaDay: { $ne: null },
    quotaMonth: { $ne: null },
  });

  for (const record of staleDownloads) {
    await failDownloadAndReleaseQuota(
      record._id,
      userId,
      record.quotaDay,
      record.quotaMonth
    );
  }
};

const reserveQuota = async (
  userId,
  limits,
  startOfDay,
  startOfMonth
) => {
  return users.findOneAndUpdate(
    {
      _id: userId,
      $expr: {
        $and: [
          {
            $lt: [
              {
                $cond: [
                  {
                    $gte: [
                      "$dailyDownloadReset",
                      startOfDay,
                    ],
                  },
                  { $ifNull: ["$dailyDownloadCount", 0] },
                  0,
                ],
              },
              limits.daily,
            ],
          },
          {
            $lt: [
              {
                $cond: [
                  {
                    $gte: [
                      "$monthlyDownloadReset",
                      startOfMonth,
                    ],
                  },
                  { $ifNull: ["$monthlyDownloadCount", 0] },
                  0,
                ],
              },
              limits.monthly,
            ],
          },
        ],
      },
    },
    [
      {
        $set: {
          dailyDownloadCount: {
            $cond: [
              {
                $gte: [
                  "$dailyDownloadReset",
                  startOfDay,
                ],
              },
              {
                $add: [
                  { $ifNull: ["$dailyDownloadCount", 0] },
                  1,
                ],
              },
              1,
            ],
          },

          monthlyDownloadCount: {
            $cond: [
              {
                $gte: [
                  "$monthlyDownloadReset",
                  startOfMonth,
                ],
              },
              {
                $add: [
                  { $ifNull: ["$monthlyDownloadCount", 0] },
                  1,
                ],
              },
              1,
            ],
          },

          dailyDownloadReset: startOfDay,
          monthlyDownloadReset: startOfMonth,
        },
      },
    ],
    { new: true }
  );
};

const acquireDownloadLock = async (userId, videoId, token) => {
  await downloadlock.deleteOne({
    userId,
    videoId,
    expiresAt: { $lte: new Date() },
  });

  try {
    await downloadlock.create({
      userId,
      videoId,
      token,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return true;
  } catch (error) {
    if (error.code === 11000) {
      return false;
    }

    throw error;
  }
};

const releaseDownloadLock = async (userId, videoId, token) => {
  await downloadlock.deleteOne({
    userId,
    videoId,
    token,
  });
};

export const downloadVideo = async (req, res) => {
  const userId = req.user._id;
  const { videoId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(videoId)) {
    return res.status(400).json({
      message: "Invalid video ID",
    });
  }

  let reservationMade = false;
  let downloadRecord = null;
  let startOfDay;
  let startOfMonth;
  let lockToken = null;

  try {
    const currentUser = await syncSubscription(userId);

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    await recoverStalePendingDownloads(userId);

    const now = new Date();
    const plan = currentUser.subscriptionPlan || "Free";
    const limits = downloadLimits[plan];

    if (!limits) {
      return res.status(403).json({
        message: "Invalid subscription plan",
      });
    }

    if (
      plan !== "Free" &&
      (!currentUser.subscriptionExpiryDate ||
        new Date(currentUser.subscriptionExpiryDate) <= now)
    ) {
      return res.status(403).json({
        message: "Your subscription has expired",
      });
    }

    const selectedVideo = await video.findById(videoId);

    if (!selectedVideo) {
      return res.status(404).json({
        message: "Video not found",
      });
    }

    lockToken = randomUUID();

    const lockAcquired = await acquireDownloadLock(
      userId,
      videoId,
      lockToken
    );

    if (!lockAcquired) {
      lockToken = null;

      return res.status(409).json({
        message: "A download request for this video is already in progress",
      });
    }

    const existingDownload = await download.findOne({
      userId,
      videoId,
      downloadDate: {
        $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      },
      status: { $in: ["pending", "completed"] },
    });

    if (existingDownload) {
      return res.status(409).json({
        message: "You have already downloaded this video recently",
      });
    }

    const periods = getPeriodDates(now);
    startOfDay = periods.startOfDay;
    startOfMonth = periods.startOfMonth;

    const reservedUser = await reserveQuota(
      userId,
      limits,
      startOfDay,
      startOfMonth
    );

    if (!reservedUser) {
      const latestUser = await users.findById(userId);

      if (!latestUser) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      const usedToday =
        latestUser.dailyDownloadReset &&
        new Date(latestUser.dailyDownloadReset) >= startOfDay
          ? latestUser.dailyDownloadCount || 0
          : 0;

      const usedThisMonth =
        latestUser.monthlyDownloadReset &&
        new Date(latestUser.monthlyDownloadReset) >= startOfMonth
          ? latestUser.monthlyDownloadCount || 0
          : 0;

      if (usedToday >= limits.daily) {
        return res.status(403).json({
          message: "Daily download limit reached",
          dailyLimit: limits.daily,
          monthlyLimit: limits.monthly,
          remainingDaily: 0,
          remainingMonthly: Math.max(
            0,
            limits.monthly - usedThisMonth
          ),
        });
      }

      if (usedThisMonth >= limits.monthly) {
        return res.status(403).json({
          message: "Monthly download limit reached",
          dailyLimit: limits.daily,
          monthlyLimit: limits.monthly,
          remainingDaily: Math.max(
            0,
            limits.daily - usedToday
          ),
          remainingMonthly: 0,
        });
      }

      return res.status(409).json({
        message: "Unable to reserve download quota. Please try again.",
      });
    }

    reservationMade = true;

    const userAgent = req.headers["user-agent"] || "";

    let browser = "Unknown";

    if (userAgent.includes("Edg/")) browser = "Edge";
    else if (userAgent.includes("Chrome/")) browser = "Chrome";
    else if (userAgent.includes("Firefox/")) browser = "Firefox";
    else if (userAgent.includes("Safari/")) browser = "Safari";

    try {
      downloadRecord = await download.create({
        userId,
        videoId,
        quotaDay: startOfDay,
        quotaMonth: startOfMonth,
        ipAddress: req.ip || "",
        device: userAgent,
        browser,
        subscriptionPlan: plan,
        fileSize: selectedVideo.filesize,
        status: "pending",
        quotaReserved: true,
      });
    } catch (error) {
      await releaseQuota(userId, startOfDay, startOfMonth);
      reservationMade = false;
      throw error;
    }

    try {
      const response = await fetch(selectedVideo.filepath);

      if (!response.ok || !response.body) {
        throw new Error(
          `Unable to retrieve video file. Status: ${response.status}`
        );
      }

      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${encodeURIComponent(selectedVideo.filename)}"`
      );

      res.setHeader(
        "Content-Type",
        selectedVideo.filetype || "application/octet-stream"
      );

      if (response.headers.get("content-length")) {
        res.setHeader(
          "Content-Length",
          response.headers.get("content-length")
        );
      }

      await pipeline(Readable.fromWeb(response.body), res);

      await download.findByIdAndUpdate(downloadRecord._id, {
        status: "completed",
      });
    } catch (error) {
      console.error("Actual video download error:", error);

      await failDownloadAndReleaseQuota(
        downloadRecord._id,
        userId,
        startOfDay,
        startOfMonth
      );

      reservationMade = false;

      if (!res.headersSent) {
        return res.status(500).json({
          message: "Video download failed",
          error: error.message,
        });
      }
    }
  } catch (error) {
    console.error("Download error:", error);

    if (reservationMade && !downloadRecord) {
      await releaseQuota(userId, startOfDay, startOfMonth);
    }

    if (!res.headersSent) {
      return res.status(500).json({
        message: "Something went wrong",
      });
    }
  } finally {
    if (lockToken) {
      try {
        await releaseDownloadLock(userId, videoId, lockToken);
      } catch (error) {
        console.error("Download lock release error:", error);
      }
    }
  }
};

export const getDownloadHistory = async (req, res) => {
  try {
    const downloads = await download
      .find({ userId: req.user._id })
      .populate("videoId", "videotitle filepath filesize filename")
      .sort({ downloadDate: -1 });

    return res.status(200).json(downloads);
  } catch (error) {
    console.error("Download history error:", error);

    return res.status(500).json({
      message: "Unable to fetch download history",
    });
  }
};

export const getDownloadQuota = async (req, res) => {
  try {
    const currentUser = await syncSubscription(req.user._id);

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    await recoverStalePendingDownloads(req.user._id);

    const updatedUser = await syncSubscription(req.user._id);

    const now = new Date();
    const plan = updatedUser.subscriptionPlan || "Free";
    const limits = downloadLimits[plan];

    if (!limits) {
      return res.status(403).json({
        message: "Invalid subscription plan",
      });
    }

    if (
      plan !== "Free" &&
      (!updatedUser.subscriptionExpiryDate ||
        new Date(updatedUser.subscriptionExpiryDate) <= now)
    ) {
      return res.status(403).json({
        message: "Your subscription has expired",
      });
    }

    const { startOfDay, startOfMonth } = getPeriodDates(now);

    const usedToday =
      updatedUser.dailyDownloadReset &&
      new Date(updatedUser.dailyDownloadReset) >= startOfDay
        ? updatedUser.dailyDownloadCount || 0
        : 0;

    const usedThisMonth =
      updatedUser.monthlyDownloadReset &&
      new Date(updatedUser.monthlyDownloadReset) >= startOfMonth
        ? updatedUser.monthlyDownloadCount || 0
        : 0;

    return res.status(200).json({
      plan,
      dailyLimit: limits.daily,
      monthlyLimit: limits.monthly,
      usedToday,
      usedThisMonth,
      remainingDaily: Math.max(0, limits.daily - usedToday),
      remainingMonthly: Math.max(
        0,
        limits.monthly - usedThisMonth
      ),
    });
  } catch (error) {
    console.error("Download quota error:", error);

    return res.status(500).json({
      message: "Unable to fetch download quota",
    });
  }
};
