import mongoose from "mongoose";

const trustedDeviceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true,
  },
  deviceTokenHash: {
    type: String,
    required: true,
    unique: true,
  },
  deviceName: {
    type: String,
    default: "Unknown device",
  },
  ipAddress: {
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
  lastUsedAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
});

trustedDeviceSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export default mongoose.model("TrustedDevice", trustedDeviceSchema);