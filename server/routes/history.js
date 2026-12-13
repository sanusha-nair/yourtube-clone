
import express from "express";
import {
  getallhistoryVideo,
  handlehistory,
  handleview,
  saveWatchProgress,
  getWatchProgress,
} from "../controllers/history.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.get("/progress/:videoId", verifyUser, getWatchProgress);
routes.post("/progress/:videoId", verifyUser, saveWatchProgress);
routes.get("/:userId", verifyUser, getallhistoryVideo);
routes.post("/views/:videoId", verifyUser, handleview);
routes.post("/:videoId", verifyUser, handlehistory);

export default routes;
