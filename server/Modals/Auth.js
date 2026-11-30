
import mongoose from "mongoose";

const userschema = mongoose.Schema({
  email: { type: String, required: true },
  name: { type: String },
  channelname: { type: String },
  description: { type: String },
  image: { type: String },
  subscribedChannels: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
  ],
  joinedon: { type: Date, default: Date.now },
});

export default mongoose.model("user", userschema);
