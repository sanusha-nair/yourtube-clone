
import express from "express";
import {
  createMeeting,
  joinMeeting,
  muteParticipant,
  removeParticipant,
  toggleMeetingLock,
  toggleCoHost,
  uploadMeetingFile,
  uploadMeetingRecording,
  setupE2EE,
  getE2EEChallenge,
  verifyE2EEPassphrase,
} from "../controllers/meeting.js";
import meetingUpload from "../filehelper/meetingUpload.js";
import meetingRecordingUpload from "../filehelper/meetingRecordingUpload.js";
import { verifyUser } from "../middleware/auth.js";

const routes = express.Router();

routes.post("/create", verifyUser, createMeeting);
routes.post("/join/:roomName", verifyUser, joinMeeting);

routes.post("/e2ee/setup", verifyUser, setupE2EE);
routes.post("/e2ee/challenge/:roomName", verifyUser, getE2EEChallenge);
routes.post("/e2ee/verify/:roomName", verifyUser, verifyE2EEPassphrase);

routes.post("/cohost", verifyUser, toggleCoHost);
routes.post("/mute", verifyUser, muteParticipant);
routes.post("/remove", verifyUser, removeParticipant);
routes.post("/lock", verifyUser, toggleMeetingLock);

routes.post(
  "/recording/upload",
  verifyUser,
  meetingRecordingUpload.single("file"),
  uploadMeetingRecording
);

routes.post(
  "/upload",
  verifyUser,
  meetingUpload.single("file"),
  uploadMeetingFile
);

export default routes;
