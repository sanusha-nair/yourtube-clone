
import express from "express";
import {
  login,
  updateprofile,
  handlesubscription,
  getsubscriptions,
  searchUsers,
} from "../controllers/auth.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.post("/login", login);
routes.patch("/update/:id", updateprofile);

routes.post("/subscribe/:channelId", handlesubscription);
routes.get("/subscriptions/:userId", getsubscriptions);
routes.get("/search", searchUsers);

export default routes;
