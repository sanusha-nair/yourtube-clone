import React, { useState } from "react";
import { useRouter } from "next/router";
import axiosInstance from "@/lib/axiosinstance";

type MeetingMode = "recordable" | "private";

const deriveVerifier = async (passphrase: string, salt: string) => {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: 310000,
      hash: "SHA-256",
    },
    key,
    256,
  );

  return Array.from(new Uint8Array(bits))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const MeetingLobby = () => {
  const router = useRouter();

  const [passphrase, setPassphrase] = useState("");
  const [roomId, setRoomId] = useState("");
  const [createdRoomId, setCreatedRoomId] = useState("");
  const [meetingMode, setMeetingMode] = useState<MeetingMode>("recordable");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const meetingLink =
    typeof window !== "undefined" && createdRoomId
      ? `${window.location.origin}/meeting/${createdRoomId}`
      : "";

  const createMeeting = async () => {
    if (meetingMode === "private" && passphrase.trim().length < 12) {
      setError(
        "Private meeting passphrase must contain at least 12 characters.",
      );
      return;
    }

    try {
      setLoading(true);
      setError("");
      setCreatedRoomId("");
      setCopied("");

      const response = await axiosInstance.post("/meeting/create", {
        mode: meetingMode,
      });

      const newRoomId = response.data.roomName;

      if (meetingMode === "private") {
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");

        const verifier = await deriveVerifier(passphrase, salt);

        await axiosInstance.post("/meeting/e2ee/setup", {
          roomName: newRoomId,
          salt,
          verifier,
        });
      }

      setCreatedRoomId(newRoomId);
      setPassphrase("");
    } catch (err: any) {
      console.error("Meeting creation failed:", err);
      setError(
        err.response?.data?.message || "Unable to create or configure meeting.",
      );
    } finally {
      setLoading(false);
    }
  };

  const joinMeeting = async () => {
    if (!roomId.trim()) {
      setError("Please enter a meeting ID.");
      return;
    }

    setError("");
    await router.push(`/meeting/${roomId.trim()}`);
  };

  const copyText = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
    } catch {
      setError("Unable to copy. Please copy the text manually.");
    }
  };

  const selectedCard = "border-blue-600 bg-blue-50 text-gray-900";

  const unselectedCard =
    "border-gray-300 dark:border-gray-700 bg-transparent text-foreground";

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold">YourTube Meetings</h1>
          <p className="text-gray-500 mt-2">
            Start a new meeting or join an existing one.
          </p>
        </div>

        <div className="border border-gray-300 dark:border-gray-700 rounded-xl p-6 space-y-4">
          <h2 className="text-xl font-semibold">Create a meeting</h2>

          <div className="space-y-3">
            <p className="text-sm font-medium">Choose meeting mode</p>

            <button
              type="button"
              onClick={() => setMeetingMode("recordable")}
              className={`w-full text-left border rounded-lg p-4 transition ${
                meetingMode === "recordable" ? selectedCard : unselectedCard
              }`}
            >
              <span className="font-semibold block text-inherit">
                Standard meeting + Recording
              </span>

              <span className="text-sm text-gray-600 block mt-1">
                Host can start and stop a cloud recording. Meeting media is not
                end-to-end encrypted.
              </span>

              <span className="text-xs text-blue-600 block mt-2">
                {meetingMode === "recordable" ? "✓ Selected" : "Select mode"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMeetingMode("private")}
              className={`w-full text-left border rounded-lg p-4 transition ${
                meetingMode === "private" ? selectedCard : unselectedCard
              }`}
            >
              <span className="font-semibold block text-inherit">
                Private meeting + E2EE
              </span>

              <span className="text-sm text-gray-600 block mt-1">
                End-to-end encryption for meeting audio, video and LiveKit chat
                messages. Cloud recording is disabled.
              </span>

              <span className="text-xs text-blue-600 block mt-2">
                {meetingMode === "private" ? "✓ Selected" : "Select mode"}
              </span>
            </button>
          </div>

          {meetingMode === "private" && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Create meeting passphrase
                </label>

                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Minimum 12 characters"
                  autoComplete="new-password"
                  className="w-full p-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent"
                />

                <p className="text-xs text-gray-500">
                  Share this passphrase privately with people you want to
                  invite.
                </p>
              </div>

              <p className="text-xs text-orange-600">
                Participants will need the meeting encryption key to connect.
                Cloud-hosted file attachments will need separate encryption
                before they can safely be shared in this mode.
              </p>
            </>
          )}

          <button
            onClick={createMeeting}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3 disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create New Meeting"}
          </button>

          {createdRoomId && (
            <div className="border border-gray-300 dark:border-gray-700 rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-green-600">
                Meeting created successfully!
              </h3>

              <p className="text-sm text-gray-500">
                Mode:{" "}
                {meetingMode === "private"
                  ? "Private meeting + E2EE"
                  : "Standard meeting + Recording"}
              </p>

              <div>
                <p className="text-sm text-gray-500 mb-1">Meeting ID</p>
                <p className="text-sm break-all font-mono">{createdRoomId}</p>
              </div>

              <button
                onClick={() => copyText(createdRoomId, "id")}
                className="w-full border rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                {copied === "id" ? "Meeting ID Copied!" : "Copy Meeting ID"}
              </button>

              <div>
                <p className="text-sm text-gray-500 mb-1">Meeting Link</p>
                <p className="text-sm break-all">{meetingLink}</p>
              </div>

              <button
                onClick={() => copyText(meetingLink, "link")}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-2"
              >
                {copied === "link" ? "Link Copied!" : "Copy Meeting Link"}
              </button>

              <button
                onClick={() => router.push(`/meeting/${createdRoomId}`)}
                className="w-full bg-gray-800 hover:bg-gray-900 text-white rounded-lg p-2"
              >
                Enter Meeting
              </button>
            </div>
          )}

          <div className="border-t border-gray-300 dark:border-gray-700 pt-5 space-y-3">
            <h2 className="text-xl font-semibold">Join a meeting</h2>

            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Enter meeting ID"
              className="w-full p-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent"
            />

            <button
              onClick={joinMeeting}
              disabled={loading}
              className="w-full bg-gray-800 hover:bg-gray-900 text-white rounded-lg p-3 disabled:opacity-50"
            >
              Join Meeting
            </button>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}
        </div>
      </div>
    </div>
  );
};

export default MeetingLobby;
