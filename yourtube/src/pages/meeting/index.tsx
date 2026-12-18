import React, { useState } from "react";
import { useRouter } from "next/router";
import axiosInstance from "@/lib/axiosinstance";

const MeetingLobby = () => {
  const router = useRouter();

  const [roomId, setRoomId] = useState("");
  const [createdRoomId, setCreatedRoomId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const meetingLink =
    typeof window !== "undefined" && createdRoomId
      ? `${window.location.origin}/meeting/${createdRoomId}`
      : "";

  const createMeeting = async () => {
    try {
      setLoading(true);
      setError("");
      setCreatedRoomId("");

      const response = await axiosInstance.post("/meeting/create");
      setCreatedRoomId(response.data.roomName);
    } catch (err: any) {
      console.error("Meeting creation failed:", err);
      setError(err.response?.data?.message || "Unable to create meeting.");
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
