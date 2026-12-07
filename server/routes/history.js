
import express from "express";
import {
  getallhistoryVideo,
  handlehistory,
  handleview,
} from "../controllers/history.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.get("/:userId", verifyUser, getallhistoryVideo);
routes.post("/views/:videoId", verifyUser, handleview);
routes.post("/:videoId", verifyUser, handlehistory);

export default routes;
