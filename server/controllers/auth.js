
import mongoose from "mongoose";
import users from "../Modals/Auth.js";
import admin from "../config/firebase.js";
import LoginActivity from "../Modals/LoginActivity.js";
import { UAParser } from "ua-parser-js";
console.log("LOGIN CONTROLLER HIT");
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

    let user = await users.findOne({ email: decodedToken.email });

    if (!user) {
      user = await users.create({
        email: decodedToken.email,
        name: decodedToken.name,
        image: decodedToken.picture || "",
      });
    }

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

    if (ipAddress.startsWith("::ffff:")) {
      ipAddress = ipAddress.substring(7);
    }

    let deviceType = "Unknown";

    if (deviceInfo.device.type === "mobile") {
      deviceType = "Mobile";
    } else if (deviceInfo.device.type === "tablet") {
      deviceType = "Tablet";
    } else if (!deviceInfo.device.type || deviceInfo.device.type === "desktop") {
      deviceType = "Desktop";
    }

let locationData = {};

try {
  if (ipAddress && ipAddress !== "::1" && ipAddress !== "127.0.0.1") {
    const response = await fetch(`https://ipapi.co/${ipAddress}/json/`);
    const responseText = await response.text();

console.log("GEOLOCATION STATUS:", response.status);
console.log("GEOLOCATION RESPONSE:", responseText.slice(0, 500));

let data;

try {
  if (ipAddress && ipAddress !== "::1" && ipAddress !== "127.0.0.1") {
    const response = await fetch(`https://ipwho.is/${ipAddress}`);
    const data = await response.json();

    console.log("GEOLOCATION API RESPONSE:", data);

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
console.log("SAVING LOGIN ACTIVITY FOR:", user.email);
    await LoginActivity.create({
      userId: user._id,
      ipAddress,
      browser: deviceInfo.browser.name || "Unknown",
      browserVersion: deviceInfo.browser.version || "",
      operatingSystem: deviceInfo.os.name || "Unknown",
      deviceType,
      deviceModel: deviceInfo.device.model || "",
      status: "Success",
      city: locationData.city || "",
state: locationData.state || "",
country: locationData.country || "",
approximateLocation: locationData.approximateLocation || "",
    });

    return res.status(200).json({ result: user });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(401).json({ message: "Authentication failed" });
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
  if (preferredLanguage !== undefined)
    updateFields.preferredLanguage = preferredLanguage;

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
    return res.status(400).json({ message: "You cannot subscribe to yourself" });
  }

  try {
    const channel = await users.findById(channelId);
    const currentUser = await users.findById(userId);

    if (!channel || !currentUser) {
      return res.status(404).json({ message: "User or channel not found" });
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
      .populate("subscribedChannels", "channelname name image description");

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
    return res.status(500).json({ message: "Unable to search users" });
  }
};
