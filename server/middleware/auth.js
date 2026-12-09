import admin from "../config/firebase.js";



import users from "../Modals/Auth.js";
import TrustedDevice from "../Modals/TrustedDevice.js";
import crypto from "node:crypto";

export const verifyUser = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const decodedToken = await admin.auth().verifyIdToken(token);

    if (!decodedToken.email || !decodedToken.email_verified) {
      return res.status(401).json({
        message: "Verified email required",
      });
    }

    const user = await users.findOne({
      email: decodedToken.email.toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        message: "User not found",
      });
    }

    const deviceToken = req.cookies?.trustedDevice;

    if (!deviceToken) {
      return res.status(401).json({
        message: "Device verification required",
      });
    }

    const deviceTokenHash = crypto
      .createHash("sha256")
      .update(deviceToken)
      .digest("hex");

    const trustedDevice = await TrustedDevice.findOne({
      userId: user._id,
      deviceTokenHash,
      expiresAt: { $gt: new Date() },
    });

    if (!trustedDevice) {
      return res.status(401).json({
        message: "Device verification required",
      });
    }

    trustedDevice.lastUsedAt = new Date();
    await trustedDevice.save();

    req.user = user;
    req.trustedDevice = trustedDevice;

    next();
  } catch (error) {
    console.error("Authentication middleware error:", error);

    return res.status(401).json({
      message: "Authentication failed",
    });
  }
};

export const verifyAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({
      message: "Admin access required",
    });
  }

  next();
};