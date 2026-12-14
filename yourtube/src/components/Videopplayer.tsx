"use client";
import { useRouter } from "next/router";
import { useRef, useEffect, useState } from "react";
import Hls from "hls.js";
import axiosInstance from "../lib/axiosinstance";

interface VideoPlayerProps {
  video: {
    _id: string;
    videotitle: string;
    filepath: string;
    hlsUrl?: string;
    isPremium?: boolean;
  };
  nextVideo?: {
    _id: string;
    videotitle: string;
  } | null;
}

const speeds = [0.5, 1, 1.25, 1.5, 2];

export default function VideoPlayer({ video, nextVideo }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const [previewTime, setPreviewTime] = useState<number | null>(null);
  const [previewPosition, setPreviewPosition] = useState(0);
  useEffect(() => {
    const preview = previewRef.current;

    if (!preview || previewTime === null) return;

    const seekPreview = () => {
      if (Math.abs(preview.currentTime - previewTime) > 0.25) {
        preview.currentTime = previewTime;
      }
    };

    if (preview.readyState >= 1) {
      seekPreview();
    } else {
      preview.addEventListener("loadedmetadata", seekPreview, {
        once: true,
      });
    }

    return () => {
      preview.removeEventListener("loadedmetadata", seekPreview);
    };
  }, [previewTime]);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressSaveTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressLoaded = useRef(false);
  const resumePosition = useRef(0);
  const router = useRouter();
  const [countdown, setCountdown] = useState<number | null>(null);
  useEffect(() => {
    if (countdown === null || !nextVideo) return;

    if (countdown === 0) {
      router.push(`/watch/${nextVideo._id}`);
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((previous) => (previous === null ? null : previous - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, nextVideo, router]);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [buffered, setBuffered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [theater, setTheater] = useState(false);
  const [captionsAvailable, setCaptionsAvailable] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(false);
  const [quality, setQuality] = useState("");
  const [hlsQualities, setHlsQualities] = useState<
    { index: number; height: number; bitrate: number }[]
  >([]);
  const [selectedHlsQuality, setSelectedHlsQuality] = useState("auto");

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/+$/, "");

  const videoUrl = video?.filepath?.startsWith("http")
    ? video.filepath
    : `${backendUrl}/${video?.filepath?.replace(/^\/+/, "").replace(/\\/g, "/")}`;

  const hlsUrl = video?.hlsUrl;

  const formatTime = (time: number) => {
    if (!Number.isFinite(time)) return "0:00";

    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time % 3600) / 60);
    const seconds = Math.floor(time % 60);

    return hours > 0
      ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      : `${minutes}:${String(seconds).padStart(2, "0")}`;
  };

  const seek = (amount: number) => {
    const player = videoRef.current;
    if (!player) return;

    player.currentTime = Math.max(
      0,
      Math.min(player.duration || 0, player.currentTime + amount),
    );
  };

  const togglePlay = () => {
    const player = videoRef.current;
    if (!player) return;

    if (player.paused) {
      player.play().catch(() => {});
    } else {
      player.pause();
    }
  };

  const toggleMute = () => {
    const player = videoRef.current;
    if (!player) return;

    player.muted = !player.muted;
    setMuted(player.muted);
  };

  const changeVolume = (value: number) => {
    const player = videoRef.current;
    if (!player) return;

    player.volume = value;
    player.muted = value === 0;
    setVolume(value);
    setMuted(player.muted);
  };

  const changeSpeed = (value: number) => {
    const player = videoRef.current;
    if (!player) return;

    player.playbackRate = value;
    setSpeed(value);
  };

  const toggleFullscreen = async () => {
    const player = playerRef.current;
    if (!player) return;

    if (!document.fullscreenElement) {
      await player.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const togglePiP = async () => {
    const player = videoRef.current;
    if (!player || !document.pictureInPictureEnabled) return;

    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await player.requestPictureInPicture();
      }
    } catch (error) {
      console.error("Picture-in-Picture error:", error);
    }
  };

  const toggleCaptions = () => {
    const player = videoRef.current;
    if (!player) return;

    const tracks = player.textTracks;
    let enabled = false;

    for (let i = 0; i < tracks.length; i++) {
      if (tracks[i].mode === "showing") {
        tracks[i].mode = "disabled";
      } else {
        tracks[i].mode = "showing";
        enabled = true;
      }
    }

    setCaptionsOn(enabled);
  };

  const changeHlsQuality = (value: string) => {
    setSelectedHlsQuality(value);

    const hls = hlsRef.current;
    if (!hls) return;

    // -1 lets hls.js choose the best rendition automatically.
    hls.currentLevel = value === "auto" ? -1 : Number(value);
  };

  const showControls = () => {
    setControlsVisible(true);

    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
    }

    if (playing) {
      hideTimer.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3000);
    }
  };

  const handleKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) {
      return;
    }

    switch (event.key.toLowerCase()) {
      case " ":
        event.preventDefault();
        togglePlay();
        break;
      case "arrowleft":
        event.preventDefault();
        seek(event.shiftKey ? -30 : -10);
        break;
      case "arrowright":
        event.preventDefault();
        seek(event.shiftKey ? 30 : 10);
        break;
      case "arrowup":
        event.preventDefault();
        changeVolume(Math.min(1, volume + 0.05));
        break;
      case "arrowdown":
        event.preventDefault();
        changeVolume(Math.max(0, volume - 0.05));
        break;
      case "m":
        toggleMute();
        break;
      case "f":
        toggleFullscreen();
        break;
      case "t":
        setTheater((previous) => !previous);
        break;
      case "c":
        if (captionsAvailable) toggleCaptions();
        break;
      case "p":
        togglePiP();
        break;
      case ">":
        changeSpeed(
          speeds[Math.min(speeds.length - 1, speeds.indexOf(speed) + 1)],
        );
        break;
      case "<":
        changeSpeed(speeds[Math.max(0, speeds.indexOf(speed) - 1)]);
        break;
    }
  };

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;

    let hls: Hls | null = null;

    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoading(true);
    setBuffered(0);
    setCaptionsOn(false);
    setQuality("");
    setHlsQualities([]);
    setSelectedHlsQuality("auto");

    // Use HLS for free videos when a playlist is available.
    if (hlsUrl && !video.isPremium) {
      if (Hls.isSupported()) {
        hls = new Hls();
        hlsRef.current = hls;

        hls.loadSource(hlsUrl);
        hls.attachMedia(player);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const seenHeights = new Set<number>();
          const available = hls!.levels
            .map((level, index) => ({
              index,
              height: level.height,
              bitrate: level.bitrate,
            }))
            .filter((level) => {
              if (!level.height || seenHeights.has(level.height)) {
                return false;
              }
              seenHeights.add(level.height);
              return true;
            })
            .sort((a, b) => a.height - b.height);

          setHlsQualities(available);
          setLoading(false);
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            console.error("HLS playback error:", data);
            hls?.destroy();
            hls = null;
            hlsRef.current = null;

            // Fall back to the original MP4 if HLS fails.
            player.src = videoUrl;
            player.load();
          }
        });
      } else if (player.canPlayType("application/vnd.apple.mpegurl")) {
        // Safari supports HLS natively.
        player.src = hlsUrl;
        player.load();
      } else {
        // Unsupported HLS browser: use the original MP4.
        player.src = videoUrl;
        player.load();
      }
    } else {
      // Premium videos continue using the existing authenticated MP4 route.
      player.src = videoUrl;
      player.load();
    }

    return () => {
      if (hls) {
        hls.destroy();
      }

      if (hlsRef.current === hls) {
        hlsRef.current = null;
      }
    };
  }, [videoUrl, hlsUrl, video._id, video.isPremium]);

  useEffect(() => {
    let cancelled = false;
    let metadataHandler: (() => void) | null = null;

    progressLoaded.current = false;
    resumePosition.current = 0;

    const loadProgress = async () => {
      try {
        const response = await axiosInstance.get(
          `/history/progress/${video._id}`,
        );

        if (cancelled) return;

        const savedProgress = response.data?.progress;
        const position = Number(savedProgress?.currentTime || 0);

        resumePosition.current = savedProgress?.completed ? 0 : position;

        const player = videoRef.current;
        if (!player) return;

        const applyResume = () => {
          if (cancelled) return;

          if (player.duration > 0) {
            player.currentTime = Math.min(
              resumePosition.current,
              player.duration,
            );
          }

          progressLoaded.current = true;
        };

        if (player.readyState >= 1) {
          applyResume();
        } else {
          metadataHandler = applyResume;
          player.addEventListener("loadedmetadata", metadataHandler, {
            once: true,
          });
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Unable to load watch progress:", error);
          progressLoaded.current = true;
        }
      }
    };

    loadProgress();

    return () => {
      cancelled = true;

      const player = videoRef.current;
      if (player && metadataHandler) {
        player.removeEventListener("loadedmetadata", metadataHandler);
      }
    };
  }, [video._id]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;

    const saveProgress = async () => {
      if (
        !progressLoaded.current ||
        !Number.isFinite(player.currentTime) ||
        !Number.isFinite(player.duration) ||
        player.duration <= 0
      ) {
        return;
      }

      try {
        await axiosInstance.post(`/history/progress/${video._id}`, {
          currentTime: player.currentTime,
          duration: player.duration,
        });
      } catch (error) {
        console.error("Unable to save watch progress:", error);
      }
    };

    const startSaving = () => {
      if (progressSaveTimer.current) {
        clearInterval(progressSaveTimer.current);
      }

      progressSaveTimer.current = setInterval(saveProgress, 10000);
    };

    const stopSaving = () => {
      if (progressSaveTimer.current) {
        clearInterval(progressSaveTimer.current);
        progressSaveTimer.current = null;
      }

      saveProgress();
    };

    player.addEventListener("play", startSaving);
    player.addEventListener("pause", stopSaving);
    player.addEventListener("ended", stopSaving);

    return () => {
      if (progressSaveTimer.current) {
        clearInterval(progressSaveTimer.current);
        progressSaveTimer.current = null;
      }

      saveProgress();

      player.removeEventListener("play", startSaving);
      player.removeEventListener("pause", stopSaving);
      player.removeEventListener("ended", stopSaving);
    };
  }, [video._id]);
  useEffect(() => {
    const player = videoRef.current;
    if (!player || !("BroadcastChannel" in window)) return;

    const channel = new BroadcastChannel("yourtube-video-player");
    const playerId = `${video._id}-${Date.now()}-${Math.random()}`;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "playing" && event.data?.playerId !== playerId) {
        player.pause();
      }
    };

    const announcePlaying = () => {
      channel.postMessage({
        type: "playing",
        playerId,
        videoId: video._id,
      });
    };

    channel.addEventListener("message", handleMessage);
    player.addEventListener("play", announcePlaying);

    return () => {
      channel.removeEventListener("message", handleMessage);
      player.removeEventListener("play", announcePlaying);
      channel.close();
    };
  }, [video._id]);
  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;

    const updateTime = () => setCurrentTime(player.currentTime);
    const updateDuration = () => setDuration(player.duration || 0);
    const updatePlay = () => setPlaying(true);
    const updatePause = () => setPlaying(false);
    const updateLoading = () => setLoading(true);
    const updateReady = () => setLoading(false);

    const updateBuffer = () => {
      if (player.buffered.length && player.duration) {
        const end = player.buffered.end(player.buffered.length - 1);
        setBuffered((end / player.duration) * 100);
      }
    };

    const updateQuality = () => {
      setQuality(
        player.videoWidth && player.videoHeight
          ? `${player.videoWidth} × ${player.videoHeight}`
          : "",
      );

      setCaptionsAvailable(player.textTracks.length > 0);
    };

    player.addEventListener("timeupdate", updateTime);
    player.addEventListener("durationchange", updateDuration);
    player.addEventListener("play", updatePlay);
    player.addEventListener("pause", updatePause);
    player.addEventListener("waiting", updateLoading);
    player.addEventListener("playing", updateReady);
    player.addEventListener("canplay", updateReady);
    player.addEventListener("progress", updateBuffer);
    player.addEventListener("loadedmetadata", updateQuality);

    return () => {
      player.removeEventListener("timeupdate", updateTime);
      player.removeEventListener("durationchange", updateDuration);
      player.removeEventListener("play", updatePlay);
      player.removeEventListener("pause", updatePause);
      player.removeEventListener("waiting", updateLoading);
      player.removeEventListener("playing", updateReady);
      player.removeEventListener("canplay", updateReady);
      player.removeEventListener("progress", updateBuffer);
      player.removeEventListener("loadedmetadata", updateQuality);
    };
  }, [videoUrl]);

  useEffect(() => {
    showControls();

    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [playing]);

  return (
    <div
      ref={playerRef}
      tabIndex={0}
      onKeyDown={handleKeyboard}
      onMouseMove={showControls}
      onMouseLeave={() => {
        if (playing) setControlsVisible(false);
      }}
      className={`relative bg-black overflow-hidden outline-none ${
        theater
          ? "fixed inset-0 z-[9999] w-screen h-screen rounded-none"
          : "w-full aspect-video rounded-lg"
      }`}
    >
      <video
        ref={videoRef}
        key={video?._id}
        className="w-full h-full object-contain"
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onEnded={() => {
          if (nextVideo) {
            setCountdown(10);
          }
        }}
      >
        <track
          kind="subtitles"
          src="/subtitles.vtt"
          srcLang="en"
          label="English"
        />
        Your browser does not support the video tag.
      </video>
      {previewTime !== null && (
        <div
          className="absolute z-20 bottom-20 pointer-events-none"
          style={{
            left: `${previewPosition}px`,
            transform: "translateX(-50%)",
          }}
        >
          <video
            ref={previewRef}
            src={videoUrl}
            muted
            playsInline
            preload="metadata"
            className="w-40 aspect-video object-cover rounded border border-white shadow-lg"
          />

          <div className="text-center text-xs text-white bg-black/80 py-1">
            {formatTime(previewTime)}
          </div>
        </div>
      )}
      {countdown !== null && nextVideo && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80">
          <div className="text-center text-white p-6">
            <p className="text-lg font-semibold mb-2">Up next</p>

            <p className="text-xl font-bold mb-3">{nextVideo.videotitle}</p>

            <p className="text-4xl font-bold mb-5">{countdown}</p>

            <p className="text-sm text-gray-300 mb-5">
              Playing next video in {countdown} seconds
            </p>

            <div className="flex justify-center gap-3">
              <button
                onClick={() => setCountdown(null)}
                className="px-4 py-2 rounded bg-gray-600 hover:bg-gray-700"
              >
                Cancel
              </button>

              <button
                onClick={() => router.push(`/watch/${nextVideo._id}`)}
                className="px-4 py-2 rounded bg-red-600 hover:bg-red-700"
              >
                Play now
              </button>
            </div>
          </div>
        </div>
      )}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {!playing && !loading && (
        <button
          onClick={togglePlay}
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 text-white text-3xl"
          aria-label="Play video"
        >
          ▶
        </button>
      )}

      <div
        className={`absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent text-white transition-opacity duration-300 ${
          controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex items-center gap-2 text-xs mb-2">
          <span>{formatTime(currentTime)}</span>
          <span>/</span>
          <span>{formatTime(duration)}</span>
          <span className="ml-auto">
            {formatTime(Math.max(0, duration - currentTime))} left
          </span>
        </div>

        <div
          className="relative w-full h-1.5 bg-white/30 rounded cursor-pointer mb-3"
          onMouseMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const playerRect = playerRef.current?.getBoundingClientRect();

            if (!duration || !playerRect) return;

            const ratio = Math.max(
              0,
              Math.min(1, (event.clientX - rect.left) / rect.width),
            );

            setPreviewTime(ratio * duration);
            setPreviewPosition(
              Math.max(
                80,
                Math.min(
                  playerRect.width - 80,
                  event.clientX - playerRect.left,
                ),
              ),
            );
          }}
          onMouseLeave={() => setPreviewTime(null)}
        >
          <div
            className="absolute top-0 left-0 h-full bg-white/40 rounded"
            style={{ width: `${buffered}%` }}
          />
          <div
            className="absolute top-0 left-0 h-full bg-red-600 rounded"
            style={{
              width: `${duration ? (currentTime / duration) * 100 : 0}%`,
            }}
          />
          <input
            type="range"
            min={0}
            max={duration || 0}
            step="0.1"
            value={currentTime}
            onChange={(event) => {
              if (videoRef.current) {
                videoRef.current.currentTime = Number(event.target.value);
              }
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Seek video"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
            {playing ? "⏸" : "▶"}
          </button>

          <button onClick={() => seek(-10)} aria-label="Back 10 seconds">
            ↶10
          </button>

          <button onClick={() => seek(10)} aria-label="Forward 10 seconds">
            ↷10
          </button>

          <button onClick={toggleMute} aria-label="Mute or unmute">
            {muted || volume === 0 ? "🔇" : "🔊"}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(event) => changeVolume(Number(event.target.value))}
            className="w-20 cursor-pointer"
            aria-label="Volume"
          />

          <select
            value={speed}
            onChange={(event) => changeSpeed(Number(event.target.value))}
            className="bg-black/70 text-white text-xs rounded p-1"
            aria-label="Playback speed"
          >
            {speeds.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>

          {captionsAvailable && (
            <button
              onClick={toggleCaptions}
              className={captionsOn ? "text-red-400" : ""}
              aria-label="Toggle captions"
            >
              CC
            </button>
          )}

          {quality && <span className="text-xs">{quality}</span>}

          {hlsQualities.length > 0 && (
            <select
              value={selectedHlsQuality}
              onChange={(event) => changeHlsQuality(event.target.value)}
              className="bg-black/70 text-white text-xs rounded p-1"
              aria-label="Video quality"
              title="Video quality"
            >
              <option value="auto">Auto</option>
              {hlsQualities.map((level) => (
                <option key={level.index} value={level.index}>
                  {level.height}p
                </option>
              ))}
            </select>
          )}

          <button onClick={togglePiP} aria-label="Picture in Picture">
            PiP
          </button>

          <button
            onClick={() => {
              setTheater((previous) => !previous);
              setControlsVisible(true);
            }}
            aria-label="Theater mode"
          >
            ▣
          </button>

          <button
            onClick={toggleFullscreen}
            className="ml-auto"
            aria-label="Fullscreen"
          >
            ⛶
          </button>
        </div>
      </div>
    </div>
  );
}
