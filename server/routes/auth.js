
import express from "express";
import {
  login,
  verifyLoginOTP,
  updateprofile,
  handlesubscription,
  getsubscriptions,
  searchUsers,
  getLoginHistory,
  getTrustedDevices,
  revokeTrustedDevice,
} from "../controllers/auth.js";

import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

// Authentication
routes.post("/login", login);
routes.post("/verify-otp", verifyLoginOTP);

// Protected profile and subscription routes
routes.patch("/update/:id", verifyUser, updateprofile);
routes.post("/subscribe/:channelId", verifyUser, handlesubscription);
routes.get("/subscriptions/:userId", verifyUser, getsubscriptions);

// Account security
routes.get("/security/login-history", verifyUser, getLoginHistory);
routes.get("/security/devices", verifyUser, getTrustedDevices);
routes.delete("/security/devices/:deviceId", verifyUser, revokeTrustedDevice);

// Search
routes.get("/search", searchUsers);

export default routes;
