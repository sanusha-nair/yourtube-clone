import React, { useEffect, useRef, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";
import { useRoomContext } from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
interface MeetingRecordingProps {
  roomName: string;
  role: string;
  mode: string;
}

const MeetingRecording = ({ roomName, role, mode }: MeetingRecordingProps) => {
  const room = useRoomContext();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isHost = role === "host";
  const canRecord = isHost && mode !== "private";

  useEffect(() => {
    const handleDataReceived = (
      payload: Uint8Array,
      participant: any,
      kind: any,
      topic?: string,
    ) => {
      if (topic !== "meeting-recording") return;

      try {
        const data = JSON.parse(new TextDecoder().decode(payload));

        if (data.type === "started") {
          setNotice(`🔴 ${data.name || "The host"} started recording.`);
        } else if (data.type === "stopped") {
          setNotice("Recording has stopped.");
        }

        if (noticeTimerRef.current) {
          clearTimeout(noticeTimerRef.current);
        }

        noticeTimerRef.current = setTimeout(() => {
          setNotice("");
        }, 8000);
      } catch {
        console.error("Invalid recording notification received.");
      }
    };

    room.on(RoomEvent.DataReceived, handleDataReceived);

    return () => {
      room.off(RoomEvent.DataReceived, handleDataReceived);

      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, [room]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);

      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const broadcastRecordingEvent = async (type: "started" | "stopped") => {
    try {
      const payload = new TextEncoder().encode(
        JSON.stringify({
          type,
          name: room.localParticipant.name || "The host",
        }),
      );

      await room.localParticipant.publishData(payload, {
        reliable: true,
        topic: "meeting-recording",
      });
    } catch (broadcastError) {
      console.error("Unable to send recording notification:", broadcastError);
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(
      2,
      "0",
    )}`;
  };

  const startRecording = async () => {
    try {
      setError("");
      setStatus("");

      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error("Screen recording is not supported by this browser.");
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: 30,
        },
        audio: true,
      });

      if (!stream.getAudioTracks().length) {
        stream.getTracks().forEach((track) => track.stop());

        throw new Error(
          "Tab audio was not shared. Select the meeting tab and enable its audio.",
        );
      }

      const mimeType = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));

      if (!mimeType) {
        stream.getTracks().forEach((track) => track.stop());

        throw new Error("Your browser does not support WebM recording.");
      }

      chunksRef.current = [];
      streamRef.current = stream;

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 2500000,
      });

      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("Recording encountered an error.");
      };

      recorder.onstop = async () => {
        if (timerRef.current) clearInterval(timerRef.current);

        setRecording(false);
        setUploading(true);
        setStatus("Preparing recording...");

        await broadcastRecordingEvent("stopped");

        const blob = new Blob(chunksRef.current, {
          type: "video/webm",
        });

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        try {
          if (!blob.size) {
            throw new Error("Recording is empty.");
          }

          if (blob.size > 90 * 1024 * 1024) {
            throw new Error(
              "Recording exceeds the 90 MB upload limit. Try a shorter meeting.",
            );
          }

          const formData = new FormData();

          const recordingFile = new File(
            [blob],
            `meeting-${roomName}-${Date.now()}.webm`,
            {
              type: "video/webm",
            },
          );

          console.log("Upload file type:", recordingFile.type);

          formData.append("file", recordingFile);
          formData.append("roomName", roomName);

          setStatus("Uploading recording...");

          const response = await axiosInstance.post(
            "/meeting/recording/upload",
            formData,
            {
              onUploadProgress: (progressEvent) => {
                if (!progressEvent.total) return;

                const percentage = Math.round(
                  (progressEvent.loaded * 100) / progressEvent.total,
                );

                setStatus(`Uploading recording: ${percentage}%`);
              },
            },
          );

          setStatus("Recording saved successfully.");

          window.open(
            response.data.recording.url,
            "_blank",
            "noopener,noreferrer",
          );
        } catch (uploadError: any) {
          setError(
            uploadError.response?.data?.message ||
              uploadError.message ||
              "Unable to upload recording.",
          );

          setStatus("");
        } finally {
          setUploading(false);
          chunksRef.current = [];
        }
      };

      stream.getVideoTracks()[0].addEventListener("ended", () => {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      });

      recorder.start(1000);

      setRecording(true);
      setElapsed(0);
      setStatus("Recording in progress");

      await broadcastRecordingEvent("started");

      timerRef.current = setInterval(() => {
        setElapsed((previous) => previous + 1);
      }, 1000);
    } catch (recordingError: any) {
      setError(recordingError.message || "Unable to start recording.");
      setStatus("");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      setStatus("Finishing recording...");
    }
  };

  return (
    <>
      {notice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[120] bg-gray-900 text-white px-5 py-3 rounded-xl shadow-xl text-sm">
          {notice}
        </div>
      )}

      {canRecord && (
        <div className="fixed bottom-5 right-5 z-[110] bg-white text-black rounded-xl shadow-2xl p-4 w-64">
          <div className="font-semibold mb-3">Meeting Recording</div>

          {recording && (
            <div className="flex items-center gap-2 mb-3">
              <span className="h-3 w-3 rounded-full bg-red-600 animate-pulse" />
              <span className="font-mono">{formatTime(elapsed)}</span>
            </div>
          )}

          {!recording && !uploading && (
            <button
              onClick={startRecording}
              className="w-full bg-red-600 hover:bg-red-700 text-white rounded-lg py-2"
            >
              ● Start Recording
            </button>
          )}

          {recording && (
            <button
              onClick={stopRecording}
              className="w-full bg-gray-800 hover:bg-black text-white rounded-lg py-2"
            >
              ■ Stop Recording
            </button>
          )}

          {uploading && <p className="text-sm text-blue-600">{status}</p>}

          {!uploading && status && (
            <p className="text-sm text-green-700 mt-2">{status}</p>
          )}

          {error && (
            <p className="text-sm text-red-600 mt-2 break-words">{error}</p>
          )}

          <p className="text-xs text-gray-500 mt-3">
            Share the meeting tab and enable tab audio. Maximum upload size: 90
            MB.
          </p>
        </div>
      )}
    </>
  );
};

export default MeetingRecording;
