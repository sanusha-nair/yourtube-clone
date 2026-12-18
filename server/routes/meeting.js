
import express from "express";
import { uploadMeetingFile } from "../controllers/meeting.js";
import meetingUpload from "../filehelper/meetingUpload.js";
import {
  createMeeting,
  joinMeeting,
  muteParticipant,
  removeParticipant,
  toggleMeetingLock,
    toggleCoHost,
} from "../controllers/meeting.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();
routes.post("/cohost", verifyUser, toggleCoHost);
routes.post("/create", verifyUser, createMeeting);
routes.post("/join/:roomName", verifyUser, joinMeeting);
routes.post("/mute", verifyUser, muteParticipant);
routes.post("/remove", verifyUser, removeParticipant);
routes.post("/lock", verifyUser, toggleMeetingLock);
routes.post(
  "/upload",
  verifyUser,
  meetingUpload.single("file"),
  uploadMeetingFile
);
export default routes;
