
import mongoose from "mongoose";

const downloadSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
      index: true,
    },

    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "videofiles",
      required: true,
    },

    downloadDate: {
      type: Date,
      default: Date.now,
    },

    ipAddress: {
      type: String,
      default: "",
    },

    device: {
      type: String,
      default: "",
    },

    browser: {
      type: String,
      default: "",
    },

    subscriptionPlan: {
      type: String,
      enum: ["Free", "Bronze", "Silver", "Gold"],
      required: true,
    },

    fileSize: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
    },

 quotaReserved: {
  type: Boolean,
  default: true,
},

quotaDay: {
  type: Date,
  default: null,
},

quotaMonth: {
  type: Date,
  default: null,
},
  },
  {
    timestamps: true,
  }
);

downloadSchema.index({ userId: 1, downloadDate: 1, status: 1 });
downloadSchema.index({ userId: 1, videoId: 1, downloadDate: -1 });

export default mongoose.model("download", downloadSchema);
