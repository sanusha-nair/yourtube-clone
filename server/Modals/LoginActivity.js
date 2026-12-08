
import mongoose from "mongoose";

const loginActivitySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true,
  },
  ipAddress: {
    type: String,
    default: "",
  },
  browser: {
    type: String,
    default: "",
  },
  browserVersion: {
    type: String,
    default: "",
  },
  operatingSystem: {
    type: String,
    default: "",
  },
  deviceType: {
    type: String,
    enum: ["Desktop", "Mobile", "Tablet", "Unknown"],
    default: "Unknown",
  },
  deviceModel: {
    type: String,
    default: "",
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
  approximateLocation: {
    type: String,
    default: "",
  },
  loginTime: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ["Success", "Failed"],
    default: "Success",
  },
});

export default mongoose.model("LoginActivity", loginActivitySchema);
