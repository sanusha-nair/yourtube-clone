
import express from "express";
import {
  getallwatchlater,
  handlewatchlater,
} from "../controllers/watchlater.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.get("/:userId", verifyUser, getallwatchlater);
routes.post("/:videoId", verifyUser, handlewatchlater);

export default routes;
