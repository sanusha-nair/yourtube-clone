import mongoose from "mongoose";

const loginOTPSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  otpHash: {
    type: String,
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  attempts: {
    type: Number,
    default: 0,
  },
  ipAddress: {
  type: String,
  default: "",
},
userAgent: {
  type: String,
  default: "",
},
browser: {
  type: String,
  default: "",
},
operatingSystem: {
  type: String,
  default: "",
},
deviceType: {
  type: String,
  default: "Unknown",
},
city: {
  type: String,
  default: "",
},
state: {
  type: String,
  default: "",
},
country: {
  type: String,
  default: "",
},
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

loginOTPSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export default mongoose.model("LoginOTP", loginOTPSchema);