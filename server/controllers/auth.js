
import mongoose from "mongoose";
import users from "../Modals/Auth.js";
import admin from "../config/firebase.js";

export const login = async (req, res) => {
  const { email, name, image } = req.body;

  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decodedToken = await admin.auth().verifyIdToken(token);

    if (
      !decodedToken.email ||
      decodedToken.email !== email ||
      decodedToken.email_verified !== true
    ) {
      return res.status(403).json({ message: "Email verification failed" });
    }

    const existingUser = await users.findOne({ email });

    if (!existingUser) {
      const newUser = await users.create({ email, name, image });
      return res.status(201).json({ result: newUser });
    }

    return res.status(200).json({ result: existingUser });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(401).json({ message: "Authentication failed" });
  }
};

export const updateprofile = async (req, res) => {
  const { id: _id } = req.params;
  const { channelname, description, location, preferredLanguage } = req.body;

  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }

  try {
    const updatedata = await users.findByIdAndUpdate(
      _id,
      {
        $set: {
          channelname,
          description,
          location,
          preferredLanguage,
        },
      },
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
