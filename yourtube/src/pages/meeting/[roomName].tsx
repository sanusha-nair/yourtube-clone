import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axiosInstance from "@/lib/axiosinstance";
import MeetingRecording from "@/components/meeting/MeetingRecording";
import {
  ExternalE2EEKeyProvider,
  Room,
  Track,
  RoomEvent,
} from "livekit-client";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useRoomContext,
  useChat,
  useParticipants,
  useLocalParticipant,
  useParticipantAttribute,
  useTrackRefContext,
  useTracks,
  GridLayout,
  ParticipantTile,
  ControlBar,
  MediaDeviceMenu,
} from "@livekit/components-react";

const EmojiChat = () => {
  const { chatMessages, send, isSending } = useChat();
  const [message, setMessage] = useState("");
  const [showChat, setShowChat] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState("");

  const emojis = [
    "😀",
    "😂",
    "😍",
    "🥳",
    "👍",
    "❤️",
    "👏",
    "🔥",
    "🎉",
    "😊",
    "🤔",
    "🙌",
  ];

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!message.trim() || isSending) return;

    try {
      await send(message.trim());
      setMessage("");
    } catch {
      setFileError("Unable to send message. Please try again.");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setFileError("");

    if (file.size > 25 * 1024 * 1024) {
      setFileError("File size must be below 25 MB.");
      e.target.value = "";
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      const roomName = window.location.pathname.split("/").pop();

      formData.append("file", file);
      formData.append("roomName", roomName || "");

      const response = await axiosInstance.post("/meeting/upload", formData);

      const attachment = {
        name: response.data.file.name,
        url: response.data.file.url,
        type: response.data.file.type,
        size: response.data.file.size,
      };

      await send("__YT_FILE__" + JSON.stringify(attachment));
    } catch (error: any) {
      setFileError(error.response?.data?.message || "File upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="fixed bottom-20 right-5 z-[100]">
      {showChat && (
        <div className="mb-3 w-80 h-96 bg-white text-black rounded-xl shadow-2xl flex flex-col overflow-hidden">
          <div className="bg-blue-600 text-white p-3 font-semibold flex justify-between">
            <span>Meeting Chat</span>
            <button onClick={() => setShowChat(false)}>✕</button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {chatMessages.map((msg, index) => {
              let attachment: {
                name: string;
                url: string;
                type: string;
                size: number;
              } | null = null;

              if (msg.message.startsWith("__YT_FILE__")) {
                try {
                  attachment = JSON.parse(
                    msg.message.substring("__YT_FILE__".length),
                  );
                } catch {
                  attachment = null;
                }
              }

              return (
                <div key={msg.id || `${msg.timestamp}-${index}`}>
                  <p className="text-xs text-gray-500">
                    {msg.from?.name || msg.from?.identity || "Participant"}
                  </p>

                  {attachment ? (
                    <a
                      href={attachment.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-blue-50 border rounded-lg p-3 text-blue-700 break-words"
                    >
                      📎 {attachment.name}
                      <span className="block text-xs text-gray-500 mt-1">
                        {(attachment.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                      <span className="text-xs underline">Open attachment</span>
                    </a>
                  ) : (
                    <p className="bg-gray-100 rounded-lg p-2 break-words">
                      {msg.message}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {fileError && (
            <p className="text-red-600 text-xs px-3 py-1">{fileError}</p>
          )}

          {showEmojis && (
            <div className="p-2 border-t flex flex-wrap gap-2">
              {emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="text-xl"
                  onClick={() => setMessage((prev) => prev + emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={sendMessage} className="p-2 border-t flex gap-2">
            <button
              type="button"
              onClick={() => setShowEmojis(!showEmojis)}
              className="text-xl"
            >
              😊
            </button>

            <label className="text-xl cursor-pointer">
              📎
              <input
                type="file"
                className="hidden"
                accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                onChange={handleFileUpload}
                disabled={uploading}
              />
            </label>

            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type a message..."
              className="min-w-0 flex-1 border rounded-lg px-2 text-sm"
            />

            <button
              type="submit"
              disabled={isSending || !message.trim()}
              className="bg-blue-600 text-white px-3 rounded-lg disabled:opacity-50"
            >
              Send
            </button>
          </form>

          {uploading && (
            <p className="text-xs text-blue-600 text-center p-1">
              Uploading attachment...
            </p>
          )}
        </div>
      )}

      <button
        onClick={() => setShowChat(!showChat)}
        className="bg-blue-600 text-white rounded-full px-5 py-3 shadow-lg"
      >
        {showChat ? "Close Chat" : "💬 Chat"}
      </button>
    </div>
  );
};

const ParticipantHandStatus = ({ participant }: { participant: any }) => {
  const handRaised = useParticipantAttribute("handRaised", {
    participant,
  });

  if (handRaised !== "true") return null;

  return (
    <span className="ml-2 text-orange-600 font-semibold" title="Hand raised">
      ✋
    </span>
  );
};

const HostControls = ({
  role,
  initialCoHostIds,
  initialLocked,
}: {
  role: string;
  initialCoHostIds: string[];
  initialLocked: boolean;
}) => {
  const participants = useParticipants();
  const [showPanel, setShowPanel] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [status, setStatus] = useState("");
  const [coHostIds, setCoHostIds] = useState<string[]>(initialCoHostIds);
  const [locked, setLocked] = useState(initialLocked);
  const [lockBusy, setLockBusy] = useState(false);

  useEffect(() => {
    setCoHostIds(initialCoHostIds);
  }, [initialCoHostIds]);

  useEffect(() => {
    setLocked(initialLocked);
  }, [initialLocked]);

  if (role !== "host" && role !== "cohost") return null;

  const roomName =
    typeof window !== "undefined"
      ? window.location.pathname.split("/").pop()
      : "";

  const handleLock = async () => {
    try {
      setLockBusy(true);
      setStatus("");

      const response = await axiosInstance.post("/meeting/lock", {
        roomName,
        locked: !locked,
      });

      setLocked(response.data.locked);
      setStatus(response.data.message);
    } catch (error: any) {
      setStatus(
        error.response?.data?.message || "Unable to update meeting lock.",
      );
    } finally {
      setLockBusy(false);
    }
  };

  const handleMute = async (participantId: string, muted: boolean) => {
    try {
      setBusyId(participantId);
      setStatus("");

      const response = await axiosInstance.post("/meeting/mute", {
        roomName,
        participantId,
        muted,
      });

      setStatus(response.data.message);
    } catch (error: any) {
      setStatus(
        error.response?.data?.message || "Unable to update microphone.",
      );
    } finally {
      setBusyId("");
    }
  };

  const handleRemove = async (participantId: string) => {
    if (!window.confirm("Remove this participant from the meeting?")) {
      return;
    }

    try {
      setBusyId(participantId);
      setStatus("");

      const response = await axiosInstance.post("/meeting/remove", {
        roomName,
        participantId,
      });

      setStatus(response.data.message);
    } catch (error: any) {
      setStatus(
        error.response?.data?.message || "Unable to remove participant.",
      );
    } finally {
      setBusyId("");
    }
  };

  const handleToggleCoHost = async (
    participantId: string,
    makeCoHost: boolean,
  ) => {
    try {
      setBusyId(participantId);
      setStatus("");

      const response = await axiosInstance.post("/meeting/cohost", {
        roomName,
        participantId,
        makeCoHost,
      });

      setCoHostIds(response.data.coHostIds);
      setStatus(response.data.message);
    } catch (error: any) {
      setStatus(
        error.response?.data?.message || "Unable to update co-host role.",
      );
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="fixed top-5 left-5 z-[100]">
      <button
        onClick={() => setShowPanel(!showPanel)}
        className="bg-blue-600 text-white px-4 py-3 rounded-lg shadow-lg"
      >
        {showPanel ? "Close Host Controls" : "⚙ Host Controls"}
      </button>

      {showPanel && (
        <div className="mt-3 w-80 max-h-[65vh] overflow-y-auto bg-white text-black rounded-xl shadow-2xl p-4">
          <h3 className="font-bold text-lg mb-3">Host Settings</h3>

          {role === "host" && (
            <button
              disabled={lockBusy}
              onClick={handleLock}
              className={`w-full text-white px-3 py-2 rounded-lg mb-4 disabled:opacity-50 ${
                locked ? "bg-green-600" : "bg-orange-600"
              }`}
            >
              {lockBusy
                ? "Updating..."
                : locked
                  ? "🔓 Unlock Meeting"
                  : "🔒 Lock Meeting"}
            </button>
          )}

          <h3 className="font-bold text-lg mb-3">Meeting Participants</h3>

          <div className="mb-3 rounded-lg bg-orange-50 p-3">
            <p className="font-semibold text-orange-700 mb-2">
              ✋ Raised Hands
            </p>

            {participants.filter((p) => p.attributes?.handRaised === "true")
              .length === 0 ? (
              <p className="text-sm text-gray-500">No raised hands</p>
            ) : (
              participants
                .filter((p) => p.attributes?.handRaised === "true")
                .map((p) => (
                  <p key={p.identity} className="text-sm text-orange-700">
                    ✋ {p.name || p.identity}
                  </p>
                ))
            )}
          </div>

          {participants.map((participant) => (
            <div key={participant.identity} className="border-b py-3">
              <p className="font-medium break-words">
                {participant.name || participant.identity}
                {participant.isLocal && " (You)"}
                <ParticipantHandStatus participant={participant} />
              </p>

              <p className="text-xs text-gray-500">
                Hand status: {participant.attributes?.handRaised || "not set"}
              </p>

              <p className="text-xs text-gray-500 mb-2">
                Microphone: {participant.isMicrophoneEnabled ? "On" : "Off"}
              </p>

              {!participant.isLocal && (
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busyId === participant.identity}
                    onClick={() =>
                      handleMute(
                        participant.identity,
                        participant.isMicrophoneEnabled,
                      )
                    }
                    className="bg-blue-600 text-white px-3 py-1 rounded text-sm disabled:opacity-50"
                  >
                    {participant.isMicrophoneEnabled ? "Mute" : "Unmute"}
                  </button>

                  <button
                    disabled={busyId === participant.identity}
                    onClick={() => handleRemove(participant.identity)}
                    className="bg-red-600 text-white px-3 py-1 rounded text-sm disabled:opacity-50"
                  >
                    Remove
                  </button>

                  {role === "host" && (
                    <button
                      disabled={busyId === participant.identity}
                      onClick={() =>
                        handleToggleCoHost(
                          participant.identity,
                          !coHostIds.includes(participant.identity),
                        )
                      }
                      className="bg-purple-600 text-white px-3 py-1 rounded text-sm disabled:opacity-50"
                    >
                      {coHostIds.includes(participant.identity)
                        ? "Remove Co-host"
                        : "Make Co-host"}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          {status && <p className="text-sm mt-3 text-blue-700">{status}</p>}
        </div>
      )}
    </div>
  );
};

const RaiseHand = () => {
  const { localParticipant } = useLocalParticipant();
  const [raised, setRaised] = useState(false);

  const toggleRaiseHand = async () => {
    const nextState = !raised;

    try {
      await localParticipant.setAttributes({
        handRaised: nextState ? "true" : "false",
      });

      setRaised(nextState);
    } catch {
      console.error("Unable to update raise hand status.");
    }
  };

  return (
    <button
      onClick={toggleRaiseHand}
      className={`fixed bottom-5 left-5 z-[100] px-4 py-3 rounded-lg shadow-lg text-white ${
        raised ? "bg-orange-600" : "bg-gray-700"
      }`}
    >
      {raised ? "✋ Lower Hand" : "✋ Raise Hand"}
    </button>
  );
};

const HandRaisedBadge = () => {
  const trackRef = useTrackRefContext();
  const handRaised = useParticipantAttribute("handRaised", {
    participant: trackRef.participant,
  });

  if (handRaised !== "true") return null;

  return (
    <div className="absolute top-3 right-3 z-50 bg-orange-500 text-white rounded-full px-3 py-2 shadow-lg">
      ✋
    </div>
  );
};

const CustomParticipantTile = () => {
  const trackRef = useTrackRefContext();

  return (
    <div className="relative h-full w-full">
      <ParticipantTile trackRef={trackRef} className="h-full w-full" />
      <HandRaisedBadge />
    </div>
  );
};

const DeviceSettings = () => {
  return (
    <div className="flex justify-center p-2">
      <MediaDeviceMenu className="px-4 py-2 rounded-lg bg-gray-700 text-white">
        ⚙ Device Settings
      </MediaDeviceMenu>
    </div>
  );
};

const SwitchCamera = () => {
  const { localParticipant } = useLocalParticipant();
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [switching, setSwitching] = useState(false);

  const switchCamera = async () => {
    const camera = localParticipant.getTrackPublication(Track.Source.Camera);

    if (!camera?.videoTrack || switching) return;

    setSwitching(true);

    try {
      await camera.videoTrack.restartTrack({
        facingMode: isFrontCamera ? "environment" : "user",
      });

      setIsFrontCamera(!isFrontCamera);
    } catch (error) {
      console.error("Unable to switch camera:", error);
      alert("Could not switch camera. Your device may not support it.");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <button
      onClick={switchCamera}
      disabled={switching}
      className="sm:hidden px-4 py-2 rounded-lg bg-gray-700 text-white disabled:opacity-50"
    >
      {switching ? "Switching..." : "🔄 Switch Camera"}
    </button>
  );
};

const MeetingVideoLayout = () => {
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], {
    onlySubscribed: false,
  });

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 min-h-0">
        <GridLayout tracks={tracks}>
          <CustomParticipantTile />
        </GridLayout>
      </div>

      <ControlBar />
      <DeviceSettings />
      <SwitchCamera />
    </div>
  );
};

const MeetingDuration = ({ createdAt }: { createdAt: number }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const update = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - createdAt) / 1000)));
    };

    update();

    const interval = setInterval(update, 1000);

    return () => clearInterval(interval);
  }, [createdAt]);

  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;

  const formatted =
    hours > 0
      ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <div className="fixed top-5 right-5 z-[100] bg-black/70 text-white px-4 py-2 rounded-lg text-sm font-mono">
      {formatted}
    </div>
  );
};

const ConnectionStatus = () => {
  const room = useRoomContext();
  const [connectionState, setConnectionState] = useState(String(room.state));
  const [quality, setQuality] = useState(
    String(room.localParticipant.connectionQuality),
  );

  useEffect(() => {
    const handleConnectionState = (state: any) => {
      setConnectionState(String(state));
    };

    const handleConnectionQuality = (participant: any, nextQuality: any) => {
      if (participant.identity === room.localParticipant.identity) {
        setQuality(String(nextQuality));
      }
    };

    room.on(RoomEvent.ConnectionStateChanged, handleConnectionState);
    room.on(RoomEvent.ConnectionQualityChanged, handleConnectionQuality);

    return () => {
      room.off(RoomEvent.ConnectionStateChanged, handleConnectionState);
      room.off(RoomEvent.ConnectionQualityChanged, handleConnectionQuality);
    };
  }, [room]);

  const connected = connectionState === "connected";
  const healthy = quality === "Excellent" || quality === "Good";

  return (
    <div className="fixed top-16 right-5 z-[100] rounded-lg bg-black/70 px-3 py-2 text-sm text-white">
      <span
        className={`mr-2 inline-block h-2 w-2 rounded-full ${
          !connected ? "bg-red-500" : healthy ? "bg-green-500" : "bg-orange-500"
        }`}
      />
      {!connected ? `Connection: ${connectionState}` : `Network: ${quality}`}
    </div>
  );
};
const deriveVerifier = async (passphrase: string, salt: string) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(salt),
      iterations: 310000,
      hash: "SHA-256",
    },
    key,
    256,
  );

  return new Uint8Array(bits);
};

const createProof = async (
  verifier: Uint8Array,
  roomName: string,
  participantId: string,
  challenge: string,
) => {
  const verifierBuffer = new ArrayBuffer(verifier.byteLength);
  new Uint8Array(verifierBuffer).set(verifier);

  const key = await crypto.subtle.importKey(
    "raw",
    verifierBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const message = new TextEncoder().encode(
    `${roomName}:${participantId}:${challenge}`,
  );
  const messageBuffer = new ArrayBuffer(message.byteLength);
  new Uint8Array(messageBuffer).set(message);

  const signature = await crypto.subtle.sign("HMAC", key, messageBuffer);

  return btoa(String.fromCharCode(...new Uint8Array(signature)));
};

const MeetingRoom = () => {
  const router = useRouter();
  const { roomName } = router.query;

  const [meetingMode, setMeetingMode] = useState("recordable");
  const [token, setToken] = useState("");
  const [serverUrl, setServerUrl] = useState("");
  const [role, setRole] = useState("participant");
  const [meetingStartTime, setMeetingStartTime] = useState<number | null>(null);
  const [coHostIds, setCoHostIds] = useState<string[]>([]);
  const [meetingLocked, setMeetingLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [passphrase, setPassphrase] = useState("");
  const [e2eeError, setE2eeError] = useState("");
  const [encryptionLoading, setEncryptionLoading] = useState(false);
  const [encryptedRoom, setEncryptedRoom] = useState<Room | null>(null);
  const [challengeData, setChallengeData] = useState<{
    challenge: string;
    salt: string;
    participantId: string;
  } | null>(null);

  const applyJoinResponse = (data: any) => {
    setToken(data.token);
    setServerUrl(data.serverUrl);
    setRole(data.role);
    setMeetingMode(data.mode || "recordable");
    setMeetingStartTime(Number(data.createdAt));
    setCoHostIds(data.coHostIds || []);
    setMeetingLocked(Boolean(data.locked));
  };

  useEffect(() => {
    if (!router.isReady || typeof roomName !== "string") return;

    let cancelled = false;

    const prepareMeeting = async () => {
      setLoading(true);
      setError("");

      try {
        try {
          const challengeResponse = await axiosInstance.post(
            `/meeting/e2ee/challenge/${encodeURIComponent(roomName)}`,
          );

          if (cancelled) return;

          setMeetingMode("private");
          setChallengeData({
            challenge: challengeResponse.data.challenge,
            salt: challengeResponse.data.salt,
            participantId: challengeResponse.data.participantId,
          });
          return;
        } catch (challengeError: any) {
          // A normal recordable meeting has no E2EE challenge. Its join endpoint
          // still decides whether a private-meeting proof is required.
        }

        const response = await axiosInstance.post(
          `/meeting/join/${encodeURIComponent(roomName)}`,
        );

        if (!cancelled) applyJoinResponse(response.data);
      } catch (err: any) {
        console.error(
          "Meeting join failed:",
          err.response?.status,
          err.response?.data || err.message,
        );

        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              `Unable to join meeting. Status: ${err.response?.status || "Network error"}`,
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    prepareMeeting();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, roomName]);

  const enableEncryption = async () => {
    if (passphrase.trim().length < 12) {
      setE2eeError("Use a passphrase with at least 12 characters.");
      return;
    }

    if (!challengeData || typeof roomName !== "string") {
      setE2eeError(
        "Encryption challenge is missing. Reload the meeting and try again.",
      );
      return;
    }

    let room: Room | null = null;

    try {
      setEncryptionLoading(true);
      setE2eeError("");

      const freshChallengeResponse = await axiosInstance.post(
        `/meeting/e2ee/challenge/${encodeURIComponent(roomName)}`,
      );

      const freshChallenge = freshChallengeResponse.data;
      const verifier = await deriveVerifier(passphrase, freshChallenge.salt);
      const proof = await createProof(
        verifier,
        roomName,
        freshChallenge.participantId,
        freshChallenge.challenge,
      );

      const keyProvider = new ExternalE2EEKeyProvider();
      await keyProvider.setKey(passphrase);

      const worker = new Worker(
        new URL("livekit-client/e2ee-worker", import.meta.url),
      );

      room = new Room({
        encryption: {
          keyProvider,
          worker,
        },
      });

      await room.setE2EEEnabled(true);

      const joinResponse = await axiosInstance.post(
        `/meeting/join/${encodeURIComponent(roomName)}`,
        {
          challenge: freshChallenge.challenge,
          proof,
        },
      );

      applyJoinResponse(joinResponse.data);
      setEncryptedRoom(room);
      setPassphrase("");
      setChallengeData(null);
    } catch (err: any) {
      if (room) await room.disconnect();

      console.error(
        "E2EE join failed:",
        err.response?.status,
        err.response?.data || err.message,
      );

      setE2eeError(
        err.response?.data?.message ||
          "Unable to verify the passphrase or join the encrypted meeting.",
      );
    } finally {
      setEncryptionLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (encryptedRoom) encryptedRoom.disconnect();
    };
  }, [encryptedRoom]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-white">
        Connecting to meeting...
      </div>
    );
  }

  if (error || (!token && meetingMode !== "private")) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground p-6">
        <p className="text-red-500">{error || "Meeting connection failed."}</p>
        <button
          onClick={() => router.push("/meeting")}
          className="bg-blue-600 text-white px-5 py-2 rounded-lg"
        >
          Back to Meetings
        </button>
      </div>
    );
  }

  if (meetingMode === "private" && !encryptedRoom) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-gray-900 rounded-xl p-6">
          <h2 className="text-2xl font-bold mb-3">🔐 Encrypted Meeting</h2>
          <p className="text-sm text-gray-300 mb-4">
            Enter the meeting passphrase shared by the host. Every participant
            must use the same passphrase. Share it through a separate secure
            channel.
          </p>

          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Meeting passphrase"
            autoComplete="off"
            className="w-full rounded-lg p-3 bg-gray-800 border border-gray-700 text-white"
          />

          {e2eeError && (
            <p className="text-red-400 text-sm mt-3">{e2eeError}</p>
          )}

          <button
            onClick={enableEncryption}
            disabled={encryptionLoading || !challengeData}
            className="w-full mt-4 bg-blue-600 hover:bg-blue-700 rounded-lg p-3 font-semibold disabled:opacity-50"
          >
            {encryptionLoading
              ? "Verifying & joining..."
              : "Enable Encryption & Join"}
          </button>
        </div>
      </div>
    );
  }

  if (!token || !serverUrl) return null;

  return (
    <div className="meeting-room h-screen w-full bg-black">
      <style jsx global>{`
        .meeting-room .lk-chat,
        .meeting-room .lk-chat-toggle,
        .meeting-room [data-lk-source="chat"],
        .meeting-room button[aria-label*="chat" i],
        .meeting-room button[title*="chat" i] {
          display: none !important;
        }
      `}</style>

      <LiveKitRoom
        room={meetingMode === "private" ? encryptedRoom! : undefined}
        video={true}
        audio={true}
        token={token}
        serverUrl={serverUrl}
        connect={true}
        onDisconnected={() => router.push("/meeting")}
        data-lk-theme="default"
        style={{ height: "100%" }}
      >
        <MeetingVideoLayout />
        <RoomAudioRenderer />
        <ConnectionStatus />

        {meetingStartTime !== null && (
          <MeetingDuration createdAt={meetingStartTime} />
        )}

        <MeetingRecording
          roomName={roomName as string}
          role={role}
          mode={meetingMode}
        />

        <EmojiChat />

        <HostControls
          role={role}
          initialCoHostIds={coHostIds}
          initialLocked={meetingLocked}
        />

        <RaiseHand />
      </LiveKitRoom>
    </div>
  );
};

export default MeetingRoom;
