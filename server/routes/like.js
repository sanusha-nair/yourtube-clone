
import express from "express";
import { handlelike, getallLikedVideo } from "../controllers/like.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.get("/:userId", verifyUser, getallLikedVideo);
routes.post("/:videoId", verifyUser, handlelike);

export default routes;
