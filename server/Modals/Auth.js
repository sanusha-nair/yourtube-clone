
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
  joinedon: { type: Date, default: Date.now },
});

export default mongoose.model("user", userschema);
