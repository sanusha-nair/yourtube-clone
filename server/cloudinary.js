
import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";

console.log("Cloudinary check:", {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  secret_loaded: Boolean(process.env.CLOUDINARY_API_SECRET),
  secret_length: process.env.CLOUDINARY_API_SECRET?.length,
});

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default cloudinary;
