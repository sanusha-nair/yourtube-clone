
import express from "express";
import {
  deletecomment,
  getallcomment,
  postcomment,
  editcomment,
  toggleReaction,
  translateComment,
  reportComment,
  getReportedComments,
  updateReportStatus,
  getModerationLogs,
} from "../controllers/comment.js";

import { verifyUser, verifyAdmin } from "../middleware/auth.js";

const routes = express.Router();

// Admin routes
routes.get("/admin/reports", verifyUser, verifyAdmin, getReportedComments);
routes.patch(
  "/admin/reports/:id/:reportId",
  verifyUser,
  verifyAdmin,
  updateReportStatus
);
routes.get("/admin/logs", verifyUser, verifyAdmin, getModerationLogs);

// Normal routes
routes.get("/:videoid", getallcomment);
routes.post("/postcomment", postcomment);
routes.delete("/deletecomment/:id", deletecomment);
routes.post("/editcomment/:id", editcomment);
routes.post("/reaction/:id", toggleReaction);
routes.post("/translate/:id", translateComment);
routes.post("/report/:id", reportComment);

export default routes;
