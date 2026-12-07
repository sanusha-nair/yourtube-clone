
import express from "express";
import {
  getallvideo,
  uploadvideo,
  streamPremiumVideo,
} from "../controllers/video.js";
import upload from "../filehelper/filehelper.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.post("/upload", verifyUser, upload.single("file"), uploadvideo);
routes.get("/getall", verifyUser, getallvideo);
routes.get("/stream/:videoId", streamPremiumVideo);

export default routes;
