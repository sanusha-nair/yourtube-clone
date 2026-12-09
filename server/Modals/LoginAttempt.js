import mongoose from "mongoose";

const loginAttemptSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    default: null,
  },
  email: {
    type: String,
    default: "",
  },
  ipAddress: {
    type: String,
    default: "",
  },
  attemptType: {
    type: String,
    enum: ["OTP_SENT", "OTP_SUCCESS", "OTP_FAILED", "LOGIN_BLOCKED"],
    required: true,
  },
  reason: {
    type: String,
    default: "",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model("LoginAttempt", loginAttemptSchema);