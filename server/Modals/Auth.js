
import mongoose from "mongoose";

const userschema = mongoose.Schema({
  email: { type: String, required: true },

  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },

  name: { type: String },
  channelname: { type: String },
  description: { type: String },
  image: { type: String },
  location: { type: String, default: "" },
  preferredLanguage: { type: String, default: "English" },

  subscribedChannels: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
  ],

  subscriptionPlan: {
    type: String,
    enum: ["Free", "Bronze", "Silver", "Gold"],
    default: "Free",
  },

  subscriptionStartDate: {
    type: Date,
    default: Date.now,
  },

  subscriptionExpiryDate: {
    type: Date,
    default: null,
  },

  dailyDownloadCount: {
    type: Number,
    default: 0,
  },

  monthlyDownloadCount: {
    type: Number,
    default: 0,
  },

  dailyDownloadReset: {
    type: Date,
    default: Date.now,
  },

  monthlyDownloadReset: {
    type: Date,
    default: Date.now,
  },
  themePreference: {
  type: String,
  enum: ["light", "dark", null],
  default: null,
},
themeManuallySet: {
  type: Boolean,
  default: false,
},

  joinedon: { type: Date, default: Date.now },
});

export default mongoose.model("user", userschema);
