
import express from "express";
import {
  login,
  updateprofile,
  handlesubscription,
  getsubscriptions,
} from "../controllers/auth.js";

const routes = express.Router();

routes.post("/login", login);
routes.patch("/update/:id", updateprofile);

routes.post("/subscribe/:channelId", handlesubscription);
routes.get("/subscriptions/:userId", getsubscriptions);

export default routes;
