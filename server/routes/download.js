
import express from "express";
import {
  downloadVideo,
  getDownloadHistory,
  getDownloadQuota,
} from "../controllers/download.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.get("/history/my", verifyUser, getDownloadHistory);
routes.get("/quota/my", verifyUser, getDownloadQuota);
routes.get("/:videoId", verifyUser, downloadVideo);

export default routes;
