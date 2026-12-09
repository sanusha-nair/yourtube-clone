
import mongoose from "mongoose";
import users from "../Modals/Auth.js";
import admin from "../config/firebase.js";
import LoginActivity from "../Modals/LoginActivity.js";
import { UAParser } from "ua-parser-js";
import sendEmail from "../config/mailer.js";
import LoginOTP from "../Modals/LoginOTP.js";
import TrustedDevice from "../Modals/TrustedDevice.js";
import LoginAttempt from "../Modals/LoginAttempt.js";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
const getLoginDetails = async (req) => {
  const userAgent = req.headers["user-agent"] || "";
  const parser = new UAParser(userAgent);
  const deviceInfo = parser.getResult();

  let ipAddress =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.ip ||
    "";

  if (ipAddress.startsWith("::ffff:")) {
    ipAddress = ipAddress.substring(7);
  }

  let deviceType = "Unknown";

  if (deviceInfo.device.type === "mobile") deviceType = "Mobile";
  else if (deviceInfo.device.type === "tablet") deviceType = "Tablet";
  else if (!deviceInfo.device.type || deviceInfo.device.type === "desktop") {
    deviceType = "Desktop";
  }

  let locationData = {};

  try {
    if (ipAddress && ipAddress !== "::1" && ipAddress !== "127.0.0.1") {
      const response = await fetch(`https://ipwho.is/${ipAddress}`);
      const data = await response.json();

      if (response.ok && data.success) {
        locationData = {
          city: data.city || "",
          state: data.region || "",
          country: data.country || "",
          approximateLocation:
            data.latitude != null && data.longitude != null
              ? `${data.latitude}, ${data.longitude}`
              : "",
        };
      }
    }
  } catch (error) {
    console.error("Location lookup failed:", error);
  }

  return {
    ipAddress,
    userAgent,
    browser: deviceInfo.browser.name || "Unknown",
    browserVersion: deviceInfo.browser.version || "",
    operatingSystem: deviceInfo.os.name || "Unknown",
    deviceType,
    deviceModel: deviceInfo.device.model || "",
    ...locationData,
  };
};

const saveLoginActivity = async (userId, details) => {
  await LoginActivity.create({
    userId,
    ipAddress: details.ipAddress,
    browser: details.browser,
    browserVersion: details.browserVersion,
    operatingSystem: details.operatingSystem,
    deviceType: details.deviceType,
    deviceModel: details.deviceModel,
    city: details.city || "",
    state: details.state || "",
    country: details.country || "",
    approximateLocation: details.approximateLocation || "",
    status: "Success",
  });
};

const maskEmail = (email) => {
  const [name, domain] = email.split("@");
  return `${name.substring(0, 2)}***@${domain}`;
};
export const login = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decodedToken = await admin.auth().verifyIdToken(token);

    if (!decodedToken.email || !decodedToken.email_verified) {
      return res.status(401).json({ message: "Verified email required" });
    }

    const email = decodedToken.email.toLowerCase();

    let user = await users.findOne({ email });

    if (!user) {
      user = await users.create({
        email,
        name: decodedToken.name,
        image: decodedToken.picture || "",
      });
    }

    const details = await getLoginDetails(req);

    const deviceToken = req.cookies?.trustedDevice;

    if (deviceToken) {
      const deviceTokenHash = crypto
        .createHash("sha256")
        .update(deviceToken)
        .digest("hex");

      const trustedDevice = await TrustedDevice.findOne({
        userId: user._id,
        deviceTokenHash,
        expiresAt: { $gt: new Date() },
      });

      if (trustedDevice) {
        const sameDevice =
          trustedDevice.ipAddress === details.ipAddress &&
          trustedDevice.browser === details.browser &&
          trustedDevice.operatingSystem === details.operatingSystem &&
          trustedDevice.deviceType === details.deviceType &&
          trustedDevice.city === (details.city || "") &&
          trustedDevice.state === (details.state || "") &&
          trustedDevice.country === (details.country || "");

        if (sameDevice) {
          trustedDevice.lastUsedAt = new Date();
          await trustedDevice.save();

          await saveLoginActivity(user._id, details);

          return res.status(200).json({
            requiresOTP: false,
            result: user,
          });
        }
      }
    }

    await LoginOTP.deleteMany({ userId: user._id });

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    const otpRecord = await LoginOTP.create({
      userId: user._id,
      email: user.email,
      otpHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      ipAddress: details.ipAddress,
      userAgent: details.userAgent,
      browser: details.browser,
      operatingSystem: details.operatingSystem,
      deviceType: details.deviceType,
      city: details.city || "",
      state: details.state || "",
      country: details.country || "",
    });

    try {
      await sendEmail({
        to: user.email,
        subject: "YourTube login verification code",
        html: `
          <div style="font-family: Arial, sans-serif;">
            <h2>YourTube Login Verification</h2>
            <p>Use this code to verify your login:</p>
            <h1 style="letter-spacing: 8px;">${otp}</h1>
            <p>This code expires in 10 minutes.</p>
            <p>If you did not attempt to sign in, you can ignore this email.</p>
          </div>
        `,
      });
    } catch (emailError) {
      await LoginOTP.findByIdAndDelete(otpRecord._id);
      console.error("OTP email failed:", emailError);

      return res.status(502).json({
        message: "Unable to send verification email. Please try again.",
      });
    }

    await LoginAttempt.create({
      userId: user._id,
      email: user.email,
      ipAddress: details.ipAddress,
      attemptType: "OTP_SENT",
      reason: "New or untrusted login",
    });

    return res.status(200).json({
      requiresOTP: true,
      challengeId: otpRecord._id,
      emailMasked: maskEmail(user.email),
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(401).json({
      message: "Authentication failed",
    });
  }
};
export const verifyLoginOTP = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decodedToken = await admin.auth().verifyIdToken(token);

    if (!decodedToken.email || !decodedToken.email_verified) {
      return res.status(401).json({ message: "Verified email required" });
    }

    const { challengeId, otp } = req.body;

    if (!challengeId || !/^\d{6}$/.test(String(otp || ""))) {
      return res.status(400).json({ message: "Enter a valid 6-digit OTP" });
    }

    const otpRecord = await LoginOTP.findById(challengeId);

    if (!otpRecord || otpRecord.email !== decodedToken.email.toLowerCase()) {
      return res.status(400).json({ message: "Invalid or expired verification request" });
    }

    const details = await getLoginDetails(req);

    if (
      otpRecord.ipAddress !== details.ipAddress ||
      otpRecord.userAgent !== details.userAgent
    ) {
      await LoginAttempt.create({
        userId: otpRecord.userId,
        email: otpRecord.email,
        ipAddress: details.ipAddress,
        attemptType: "LOGIN_BLOCKED",
        reason: "Device or network changed during OTP verification",
      });

      return res.status(403).json({
        message: "Login device changed. Please sign in again.",
      });
    }

    if (otpRecord.expiresAt <= new Date() || otpRecord.attempts >= 5) {
      await LoginOTP.findByIdAndDelete(challengeId);

      return res.status(400).json({
        message: "OTP expired. Please sign in again.",
      });
    }

    const isValid = await bcrypt.compare(String(otp), otpRecord.otpHash);

    if (!isValid) {
      otpRecord.attempts += 1;
      await otpRecord.save();

      await LoginAttempt.create({
        userId: otpRecord.userId,
        email: otpRecord.email,
        ipAddress: details.ipAddress,
        attemptType: "OTP_FAILED",
        reason: "Incorrect OTP",
      });

      if (otpRecord.attempts >= 5) {
        await LoginOTP.findByIdAndDelete(challengeId);
      }

      return res.status(400).json({
        message: "Incorrect OTP",
        remainingAttempts: Math.max(0, 5 - otpRecord.attempts),
      });
    }

    const user = await users.findById(otpRecord.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const deviceToken = crypto.randomBytes(32).toString("hex");
    const deviceTokenHash = crypto
      .createHash("sha256")
      .update(deviceToken)
      .digest("hex");

    const trustedDays = Math.max(
      1,
      Number(process.env.TRUSTED_DEVICE_DAYS) || 30
    );

    const expiresAt = new Date(
      Date.now() + trustedDays * 24 * 60 * 60 * 1000
    );

    await TrustedDevice.create({
      userId: user._id,
      deviceTokenHash,
      deviceName: `${details.browser} on ${details.operatingSystem}`,
      ipAddress: details.ipAddress,
      browser: details.browser,
      operatingSystem: details.operatingSystem,
      deviceType: details.deviceType,
      city: details.city || "",
      state: details.state || "",
      country: details.country || "",
      expiresAt,
    });

    res.cookie("trustedDevice", deviceToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: trustedDays * 24 * 60 * 60 * 1000,
      path: "/",
    });

    await LoginAttempt.create({
      userId: user._id,
      email: user.email,
      ipAddress: details.ipAddress,
      attemptType: "OTP_SUCCESS",
      reason: "Login verified successfully",
    });

    await saveLoginActivity(user._id, details);
    await LoginOTP.findByIdAndDelete(challengeId);

    return res.status(200).json({
      result: user,
      message: "Login verified successfully",
    });
  } catch (error) {
    console.error("OTP verification error:", error);

    return res.status(500).json({
      message: "Unable to verify OTP",
    });
  }
};

export const updateprofile = async (req, res) => {
  const { id: _id } = req.params;

  const {
    channelname,
    description,
    location,
    preferredLanguage,
    themePreference,
    themeManuallySet,
  } = req.body;

  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }

  const updateFields = {};

  if (channelname !== undefined) updateFields.channelname = channelname;
  if (description !== undefined) updateFields.description = description;
  if (location !== undefined) updateFields.location = location;

  if (preferredLanguage !== undefined) {
    updateFields.preferredLanguage = preferredLanguage;
  }

  if (themePreference !== undefined) {
    if (
      themePreference !== null &&
      !["light", "dark"].includes(themePreference)
    ) {
      return res.status(400).json({ message: "Invalid theme preference" });
    }

    updateFields.themePreference = themePreference;
  }

  if (themeManuallySet !== undefined) {
    updateFields.themeManuallySet = themeManuallySet;
  }

  try {
    const updatedata = await users.findByIdAndUpdate(
      _id,
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    if (!updatedata) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(updatedata);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const handlesubscription = async (req, res) => {
  const { userId } = req.body;
  const { channelId } = req.params;

  if (
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(channelId)
  ) {
    return res.status(400).json({ message: "Invalid user or channel ID" });
  }

  if (userId === channelId) {
    return res.status(400).json({
      message: "You cannot subscribe to yourself",
    });
  }

  try {
    const channel = await users.findById(channelId);
    const currentUser = await users.findById(userId);

    if (!channel || !currentUser) {
      return res.status(404).json({
        message: "User or channel not found",
      });
    }

    const alreadySubscribed = currentUser.subscribedChannels?.some(
      (id) => id.toString() === channelId
    );

    if (alreadySubscribed) {
      await users.findByIdAndUpdate(userId, {
        $pull: { subscribedChannels: channelId },
      });

      return res.status(200).json({ subscribed: false });
    }

    await users.findByIdAndUpdate(userId, {
      $addToSet: { subscribedChannels: channelId },
    });

    return res.status(200).json({ subscribed: true });
  } catch (error) {
    console.error("Subscription error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const getsubscriptions = async (req, res) => {
  const { userId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }

  try {
    const user = await users
      .findById(userId)
      .populate(
        "subscribedChannels",
        "channelname name image description"
      );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(user.subscribedChannels || []);
  } catch (error) {
    console.error("Get subscriptions error:", error);
    return res.status(500).json({ message: "Something went wrong" });
  }
};

export const searchUsers = async (req, res) => {
  const { q } = req.query;

  if (!q || !q.trim()) {
    return res.status(200).json([]);
  }

  try {
    const searchText = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const foundUsers = await users
      .find({
        $or: [
          { name: { $regex: searchText, $options: "i" } },
          { channelname: { $regex: searchText, $options: "i" } },
        ],
      })
      .select("name channelname image")
      .limit(10);

    return res.status(200).json(foundUsers);
  } catch (error) {
    console.error("User search error:", error);
    return res.status(500).json({
      message: "Unable to search users",
    });
  }
};
export const getLoginHistory = async (req, res) => {
  try {
    const history = await LoginActivity.find({
      userId: req.user._id,
    })
      .sort({ loginTime: -1 })
      .limit(50);

    const attempts = await LoginAttempt.find({
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      history,
      attempts,
    });
  } catch (error) {
    console.error("Login history error:", error);
    return res.status(500).json({
      message: "Unable to fetch login history",
    });
  }
};

export const getTrustedDevices = async (req, res) => {
  try {
    const devices = await TrustedDevice.find({
      userId: req.user._id,
      expiresAt: { $gt: new Date() },
    })
      .select("-deviceTokenHash")
      .sort({ lastUsedAt: -1 });

    return res.status(200).json({
      devices,
      currentDeviceId: req.trustedDevice?._id,
    });
  } catch (error) {
    console.error("Trusted devices error:", error);
    return res.status(500).json({
      message: "Unable to fetch trusted devices",
    });
  }
};

export const revokeTrustedDevice = async (req, res) => {
  try {
    const { deviceId } = req.params;

    const device = await TrustedDevice.findOne({
      _id: deviceId,
      userId: req.user._id,
    });

    if (!device) {
      return res.status(404).json({
        message: "Trusted device not found",
      });
    }

    const isCurrentDevice =
      req.trustedDevice &&
      req.trustedDevice._id.toString() === device._id.toString();

    await TrustedDevice.findByIdAndDelete(device._id);

    if (isCurrentDevice) {
      res.clearCookie("trustedDevice", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
      });
    }

    return res.status(200).json({
      message: "Device access revoked successfully",
      currentDeviceRevoked: isCurrentDevice,
    });
  } catch (error) {
    console.error("Device revocation error:", error);
    return res.status(500).json({
      message: "Unable to revoke device",
    });
  }
};