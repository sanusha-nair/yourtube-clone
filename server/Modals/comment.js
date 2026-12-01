
import mongoose from "mongoose";

const commentschema = mongoose.Schema(
  {
    userid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    videoid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "videofiles",
      required: true,
    },
    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "comment",
      default: null,
    },
    commentbody: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    usercommented: {
      type: String,
      required: true,
    },
    commentedon: {
      type: Date,
      default: Date.now,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
      },
    ],
    dislikes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
      },
    ],
    originalLanguage: {
      type: String,
      default: "English",
    },
    translations: {
      type: Map,
      of: String,
      default: {},
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editHistory: [
      {
        previousText: String,
        editedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    isDeleted: {
      type: Boolean,
      default: false,
    },
    reports: [
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    reason: {
      type: String,
      enum: [
        "Spam",
        "Harassment",
        "Hate speech",
        "Inappropriate content",
        "Misinformation",
        "Other",
      ],
      required: true,
    },
    details: {
      type: String,
      maxlength: 500,
      default: "",
    },
    reportedAt: {
      type: Date,
      default: Date.now,
    },
    reviewStatus: {
      type: String,
      enum: ["pending", "reviewed", "actioned", "dismissed"],
      default: "pending",
    },
  },
],


moderationStatus: {
  type: String,
  enum: ["visible", "flagged", "removed"],
  default: "visible",
},

moderationLogs: [
  {
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    action: {
      type: String,
      enum: ["reviewed", "actioned", "dismissed"],
      required: true,
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      default: null,
    },
    previousStatus: {
      type: String,
    },
    newStatus: {
      type: String,
    },
    actionAt: {
      type: Date,
      default: Date.now,
    },
  },
],

  },
  {
    timestamps: true,
  }
);

export default mongoose.model("comment", commentschema);
