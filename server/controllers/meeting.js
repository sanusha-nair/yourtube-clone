
import cloudinary from "../cloudinary.js";
import { extname } from "node:path";
import { Readable } from "node:stream";
import {
  randomUUID,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

import {
  AccessToken,
  RoomServiceClient,
  TrackType,
} from "livekit-server-sdk";


const createE2EEProof = (verifier, roomName, userId, challenge) => {
  return createHmac("sha256", Buffer.from(verifier, "hex"))
    .update(`${roomName}:${userId}:${challenge}`)
    .digest();
};
const getLiveKitConfig = () => {
  const url = process.env.LIVEKIT_URL?.trim();
  const key = process.env.LIVEKIT_API_KEY?.trim();
  const secret = process.env.LIVEKIT_API_SECRET?.trim();

  if (!url || !key || !secret) {
    throw new Error("LiveKit configuration is missing");
  }

  const roomService = new RoomServiceClient(
    url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"),
    key,
    secret
  );

  return {
    livekitUrl: url,
    apiKey: key,
    apiSecret: secret,
    roomService,
  };
};

const getRoomMetadata = (room) => {
  try {
    return room?.metadata ? JSON.parse(room.metadata) : {};
  } catch {
    return {};
  }
};

const createParticipantToken = async (
  config,
  roomName,
  user,
  participantName
) => {
  const token = new AccessToken(
    config.apiKey,
    config.apiSecret,
    {
      identity: user._id.toString(),
      name: participantName,
      ttl: "2h",
    }
  );

  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canUpdateOwnMetadata: true,
  });

  return await token.toJwt();
};
const e2eeChallenges = new Map();

export const setupE2EE = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName, salt, verifier } = req.body;

    if (
      !roomName ||
      typeof salt !== "string" ||
      typeof verifier !== "string" ||
      !/^[a-f0-9]{64}$/i.test(verifier)
    ) {
      return res.status(400).json({
        message: "Invalid encryption setup details",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (
      metadata.mode !== "private" ||
      metadata.hostId !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "Only the host can configure private meeting encryption",
      });
    }

    metadata.passphraseSalt = salt;
    metadata.passphraseVerifier = verifier;
    metadata.e2eeSetupComplete = true;

    await config.roomService.updateRoomMetadata(
      roomName,
      JSON.stringify(metadata)
    );

    return res.json({ message: "Encryption configured successfully" });
  } catch (error) {
    console.error("E2EE setup error:", error);
    return res.status(500).json({
      message: "Unable to configure encryption",
    });
  }
};

export const getE2EEChallenge = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName } = req.params;

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (
      metadata.mode !== "private" ||
      !metadata.e2eeSetupComplete
    ) {
      return res.status(403).json({
        message: "Private meeting encryption is not configured",
      });
    }

    const challenge = randomUUID();
    const userId = req.user._id.toString();

    e2eeChallenges.set(`${roomName}:${userId}`, {
      challenge,
      expiresAt: Date.now() + 60000,
    });

    return res.json({
      challenge,
      salt: metadata.passphraseSalt,
      participantId: userId,
    });
  } catch (error) {
    console.error("E2EE challenge error:", error);
    return res.status(500).json({
      message: "Unable to create encryption challenge",
    });
  }
};

export const verifyE2EEPassphrase = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName } = req.params;
    const { challenge, proof } = req.body;

    const userId = req.user._id.toString();
    const key = `${roomName}:${userId}`;
    const savedChallenge = e2eeChallenges.get(key);

    if (
      !savedChallenge ||
      savedChallenge.challenge !== challenge ||
      savedChallenge.expiresAt < Date.now()
    ) {
      e2eeChallenges.delete(key);
      return res.status(401).json({
        message: "Encryption verification expired. Try again.",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (!metadata.passphraseVerifier) {
      return res.status(403).json({
        message: "Encryption has not been configured",
      });
    }

    const expected = createE2EEProof(
      metadata.passphraseVerifier,
      roomName,
      userId,
      challenge
    );

    const received = Buffer.from(proof || "", "base64");

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      e2eeChallenges.delete(key);
      return res.status(401).json({
        message: "Incorrect meeting passphrase",
      });
    }

    e2eeChallenges.delete(key);

    return res.json({ verified: true });
  } catch (error) {
    console.error("E2EE verification error:", error);
    return res.status(500).json({
      message: "Unable to verify meeting passphrase",
    });
  }
};
export const createMeeting = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const mode = req.body?.mode || "recordable";

    if (!["recordable", "private"].includes(mode)) {
      return res.status(400).json({
        message: "Invalid meeting mode",
      });
    }

    const roomName = `yt-${randomUUID()}`;
    const hostId = req.user._id.toString();

    const participantName =
      req.user.name || req.user.channelname || req.user.email;

    await config.roomService.createRoom({
      name: roomName,
      emptyTimeout: 300,
      maxParticipants: 10,
      metadata: JSON.stringify({
        hostId,
        hostName: participantName,
        coHostIds: [],
        locked: false,
        createdAt: Date.now(),
        mode,
        e2eeEnabled: mode === "private",
        recordingEgressId: null,
      }),
    });

    const accessToken = await createParticipantToken(
      config,
      roomName,
      req.user,
      participantName
    );

    return res.status(201).json({
      message: "Meeting created successfully",
      roomName,
      token: accessToken,
      serverUrl: config.livekitUrl,
      host: participantName,
      role: "host",
      mode,
      e2eeEnabled: mode === "private",
    });
  } catch (error) {
    console.error("Create meeting error:", error);

    return res.status(500).json({
      message: "Failed to create meeting",
    });
  }
};

export const joinMeeting = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName } = req.params;
    const { challenge, proof } = req.body || {};

    if (!roomName || !/^yt-[a-f0-9-]{36}$/i.test(roomName)) {
      return res.status(400).json({ message: "Invalid meeting ID" });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found or already ended",
      });
    }

    const roomMetadata = getRoomMetadata(rooms[0]);
    const userId = req.user._id.toString();

    const role =
      roomMetadata.hostId === userId
        ? "host"
        : roomMetadata.coHostIds?.includes(userId)
          ? "cohost"
          : "participant";

    if (roomMetadata.locked && role !== "host") {
      return res.status(403).json({
        message: "This meeting is locked",
      });
    }

    const mode = roomMetadata.mode || "recordable";

    if (mode === "private") {
      const key = `${roomName}:${userId}`;
      const savedChallenge = e2eeChallenges.get(key);

      if (
        !roomMetadata.e2eeSetupComplete ||
        !roomMetadata.passphraseVerifier
      ) {
        return res.status(403).json({
          message: "Meeting encryption has not been configured",
        });
      }

      if (
        !savedChallenge ||
        savedChallenge.challenge !== challenge ||
        savedChallenge.expiresAt < Date.now()
      ) {
        e2eeChallenges.delete(key);
        return res.status(401).json({
          message: "Encryption verification expired. Try again.",
        });
      }

      const expected = createE2EEProof(
        roomMetadata.passphraseVerifier,
        roomName,
        userId,
        challenge
      );

      const received = Buffer.from(proof || "", "base64");

      if (
        received.length !== expected.length ||
        !timingSafeEqual(received, expected)
      ) {
        e2eeChallenges.delete(key);
        return res.status(401).json({
          message: "Incorrect meeting passphrase",
        });
      }

      e2eeChallenges.delete(key);
    }

    const participantName =
      req.user.name || req.user.channelname || req.user.email;

    const accessToken = await createParticipantToken(
      config,
      roomName,
      req.user,
      participantName
    );

    return res.json({
      message: "Ready to join meeting",
      roomName,
      token: accessToken,
      serverUrl: config.livekitUrl,
      participant: participantName,
      role,
      coHostIds: roomMetadata.coHostIds || [],
      locked: roomMetadata.locked || false,
      createdAt: roomMetadata.createdAt || Date.now(),
      mode,
      e2eeEnabled: roomMetadata.e2eeEnabled ?? mode === "private",
    });
  } catch (error) {
    console.error("Join meeting error:", error);

    return res.status(500).json({
      message: "Failed to join meeting",
    });
  }
};

export const muteParticipant = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName, participantId, muted } = req.body;

    if (
      typeof roomName !== "string" ||
      typeof participantId !== "string" ||
      typeof muted !== "boolean"
    ) {
      return res.status(400).json({
        message: "Invalid request details",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    const metadata = getRoomMetadata(rooms[0]);
    const userId = req.user._id.toString();

    if (
      metadata.hostId !== userId &&
      !metadata.coHostIds?.includes(userId)
    ) {
      return res.status(403).json({
        message: "Only the host or a co-host can mute participants",
      });
    }

    if (participantId === metadata.hostId) {
      return res.status(403).json({
        message: "The main host cannot be muted by another participant",
      });
    }

    const participants =
      await config.roomService.listParticipants(roomName);

    const participant = participants.find(
      (p) => p.identity === participantId
    );

    if (!participant) {
      return res.status(404).json({
        message: "Participant not found",
      });
    }

    const microphone = participant.tracks.find(
      (track) => track.type === TrackType.AUDIO
    );

    if (!microphone) {
      return res.status(400).json({
        message: "Participant has no published microphone track",
      });
    }

    await config.roomService.mutePublishedTrack(
      roomName,
      participantId,
      microphone.sid,
      muted
    );

    return res.json({
      message: muted ? "Participant muted" : "Participant unmuted",
    });
  } catch (error) {
    console.error("Mute participant error:", error);

    return res.status(500).json({
      message: "Unable to update participant microphone",
    });
  }
};

export const removeParticipant = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName, participantId } = req.body;

    if (
      typeof roomName !== "string" ||
      typeof participantId !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid request details",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    const metadata = getRoomMetadata(rooms[0]);
    const userId = req.user._id.toString();

    if (
      metadata.hostId !== userId &&
      !metadata.coHostIds?.includes(userId)
    ) {
      return res.status(403).json({
        message: "Only the host or a co-host can remove participants",
      });
    }

    if (participantId === metadata.hostId) {
      return res.status(403).json({
        message: "The main host cannot be removed",
      });
    }

    await config.roomService.removeParticipant(
      roomName,
      participantId
    );

    return res.json({
      message: "Participant removed successfully",
    });
  } catch (error) {
    console.error("Remove participant error:", error);

    return res.status(500).json({
      message: "Unable to remove participant",
    });
  }
};

export const toggleMeetingLock = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName, locked } = req.body;

    if (
      typeof roomName !== "string" ||
      typeof locked !== "boolean"
    ) {
      return res.status(400).json({
        message: "Invalid request details",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (metadata.hostId !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the host can lock or unlock the meeting",
      });
    }

    metadata.locked = locked;

    await config.roomService.updateRoomMetadata(
      roomName,
      JSON.stringify(metadata)
    );

    return res.json({
      message: locked ? "Meeting locked" : "Meeting unlocked",
      locked,
    });
  } catch (error) {
    console.error("Meeting lock error:", error);

    return res.status(500).json({
      message: "Unable to update meeting lock",
    });
  }
};

export const toggleCoHost = async (req, res) => {
  try {
    const config = getLiveKitConfig();
    const { roomName, participantId, makeCoHost } = req.body;

    if (
      typeof roomName !== "string" ||
      typeof participantId !== "string" ||
      typeof makeCoHost !== "boolean"
    ) {
      return res.status(400).json({
        message: "Invalid request details",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found",
      });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (metadata.hostId !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the host can manage co-hosts",
      });
    }

    if (participantId === metadata.hostId) {
      return res.status(400).json({
        message: "The host is already the meeting host",
      });
    }

    const participants =
      await config.roomService.listParticipants(roomName);

    const participantExists = participants.some(
      (p) => p.identity === participantId
    );

    if (!participantExists) {
      return res.status(404).json({
        message: "Participant is not in this meeting",
      });
    }

    metadata.coHostIds = metadata.coHostIds || [];

    if (makeCoHost) {
      if (!metadata.coHostIds.includes(participantId)) {
        metadata.coHostIds.push(participantId);
      }
    } else {
      metadata.coHostIds = metadata.coHostIds.filter(
        (id) => id !== participantId
      );
    }

    await config.roomService.updateRoomMetadata(
      roomName,
      JSON.stringify(metadata)
    );

    return res.json({
      message: makeCoHost
        ? "Participant promoted to co-host"
        : "Co-host role removed",
      coHostIds: metadata.coHostIds,
    });
  } catch (error) {
    console.error("Co-host update error:", error);

    return res.status(500).json({
      message: "Unable to update co-host role",
    });
  }
};

export const uploadMeetingFile = async (req, res) => {
  try {
    const { roomName } = req.body;

    if (!roomName || !/^yt-[a-f0-9-]{36}$/i.test(roomName)) {
      return res.status(400).json({
        message: "Invalid meeting ID",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a supported file",
      });
    }

    const config = getLiveKitConfig();
    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found or ended",
      });
    }

    const roomMetadata = getRoomMetadata(rooms[0]);

    if (
      roomMetadata.e2eeEnabled ||
      roomMetadata.mode === "private"
    ) {
      return res.status(403).json({
        message: "File sharing is disabled in private encrypted meetings",
      });
    }

    const participants =
      await config.roomService.listParticipants(roomName);

    const userId = req.user._id.toString();

    const participant = participants.find(
      (p) => p.identity === userId
    );

    if (!participant) {
      return res.status(403).json({
        message: "You must be inside this meeting to share files",
      });
    }

    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "raw",
          type: "upload",
          folder: "yourtube/meeting-files",
          public_id: `${randomUUID()}${extname(
            req.file.originalname
          ).toLowerCase()}`,
          use_filename: false,
          unique_filename: true,
        },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      );

      Readable.from(req.file.buffer).pipe(stream);
    });

    return res.status(201).json({
      message: "File uploaded successfully",
      file: {
        name: req.file.originalname,
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        size: req.file.size,
        type: req.file.mimetype,
        senderId: userId,
        senderName:
          participant.name ||
          req.user.name ||
          req.user.channelname ||
          "Participant",
      },
    });
  } catch (error) {
    console.error("Meeting file upload error:", error);

    return res.status(500).json({
      message: "Unable to upload meeting file",
    });
  }
};


export const uploadMeetingRecording = async (req, res) => {
  try {
    const { roomName } = req.body;

    if (!roomName || !/^yt-[a-f0-9-]{36}$/i.test(roomName)) {
      return res.status(400).json({
        message: "Invalid meeting ID",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Recording file is required",
      });
    }

    const allowedTypes = new Set([
      "video/webm",
      "video/mp4",
      "video/quicktime",
    ]);

    const mimeType = req.file.mimetype.split(";")[0];

    if (!allowedTypes.has(mimeType)) {
      return res.status(400).json({
        message: "Unsupported recording format",
      });
    }

    const config = getLiveKitConfig();
    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found or ended",
      });
    }

    const metadata = getRoomMetadata(rooms[0]);

    if (metadata.e2eeEnabled || metadata.mode === "private") {
      return res.status(403).json({
        message: "Recording is disabled in private meetings",
      });
    }

    const userId = req.user._id.toString();

    if (metadata.hostId !== userId) {
      return res.status(403).json({
        message: "Only the meeting host can upload recordings",
      });
    }

    const participants =
      await config.roomService.listParticipants(roomName);

    const hostIsPresent = participants.some(
      (participant) => participant.identity === userId
    );

    if (!hostIsPresent) {
      return res.status(403).json({
        message: "Host must be inside the meeting to upload its recording",
      });
    }

    const extension =
      extname(req.file.originalname).toLowerCase() || ".webm";

    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          folder: "yourtube/meeting-recordings",
          public_id: `${randomUUID()}${extension}`,
          use_filename: false,
          unique_filename: true,
        },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      );

      Readable.from(req.file.buffer).pipe(stream);
    });

    return res.status(201).json({
      message: "Meeting recording uploaded successfully",
      recording: {
        name: req.file.originalname,
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        format: uploaded.format,
        duration: uploaded.duration || null,
        size: uploaded.bytes,
      },
    });
  } catch (error) {
    console.error("Meeting recording upload error:", error);

    return res.status(500).json({
      message: "Unable to upload meeting recording",
    });
  }
};
