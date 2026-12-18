
import cloudinary from "../cloudinary.js";

import { extname } from "node:path";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { AccessToken, RoomServiceClient, TrackType } from "livekit-server-sdk";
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

export const createMeeting = async (req, res) => {
  try {
    const config = getLiveKitConfig();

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

    if (!roomName || !/^yt-[a-f0-9-]{36}$/i.test(roomName)) {
      return res.status(400).json({
        message: "Invalid meeting ID",
      });
    }

    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({
        message: "Meeting not found or already ended",
      });
    }

    const roomMetadata = rooms[0].metadata
  ? JSON.parse(rooms[0].metadata)
  : {};

console.log("LOCK STATUS ON JOIN:", roomMetadata.locked);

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
      return res.status(404).json({ message: "Meeting not found" });
    }

    const metadata = rooms[0].metadata
      ? JSON.parse(rooms[0].metadata)
      : {};

    if (
  metadata.hostId !== req.user._id.toString() &&
  !metadata.coHostIds?.includes(req.user._id.toString())
) {
      return res.status(403).json({
        message: "Only the meeting host can mute participants",
      });
    }
if (participantId === metadata.hostId) {
  return res.status(403).json({
    message: "Co-hosts cannot mute the main host",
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
      return res.status(404).json({ message: "Meeting not found" });
    }

    const metadata = rooms[0].metadata
      ? JSON.parse(rooms[0].metadata)
      : {};

    if (
  metadata.hostId !== req.user._id.toString() &&
  !metadata.coHostIds?.includes(req.user._id.toString())
) {
      return res.status(403).json({
        message: "Only the meeting host can remove participants",
      });
    }

    if (participantId === metadata.hostId) {
      return res.status(400).json({
        message: "The host cannot remove themselves",
      });
    }
if (participantId === metadata.hostId) {
  return res.status(403).json({
    message: "Co-hosts cannot remove the main host",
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

    const metadata = rooms[0].metadata
      ? JSON.parse(rooms[0].metadata)
      : {};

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

    const metadata = rooms[0].metadata
      ? JSON.parse(rooms[0].metadata)
      : {};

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

const updatedRooms = await config.roomService.listRooms([roomName]);

console.log("LOCK STATUS AFTER UPDATE:", {
  expected: locked,
  actual: JSON.parse(updatedRooms[0].metadata || "{}").locked,
});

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
      return res.status(400).json({ message: "Invalid meeting ID" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please select a supported file" });
    }

    const config = getLiveKitConfig();
    const rooms = await config.roomService.listRooms([roomName]);

    if (!rooms.length) {
      return res.status(404).json({ message: "Meeting not found or ended" });
    }

    const participants = await config.roomService.listParticipants(roomName);
    const userId = req.user._id.toString();

    const participant = participants.find((p) => p.identity === userId);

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
      public_id: `${randomUUID()}${extname(req.file.originalname).toLowerCase()}`,
      use_filename: false,
      unique_filename: true,
    },
    (error, result) => {
      if (error) reject(error);
      else resolve(result);
    }
  );

  Readable.from(req.file.buffer).pipe(stream);
});

    const token = new AccessToken(
      config.apiKey,
      config.apiSecret,
      { identity: userId, ttl: "1h" }
    );

   const fileUrl = uploaded.secure_url;

    return res.status(201).json({
      message: "File uploaded successfully",
      file: {
        name: req.file.originalname,
        url: fileUrl,
        publicId: uploaded.public_id,
        size: req.file.size,
        type: req.file.mimetype,
        senderId: userId,
        senderName: participant.name || req.user.name || req.user.channelname || "Participant",
      },
    });
  } catch (error) {
    console.error("Meeting file upload error:", error);

    return res.status(500).json({
      message: "Unable to upload meeting file",
    });
  }
};

