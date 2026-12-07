"use client";

import { useRef, useEffect } from "react";

interface VideoPlayerProps {
  video: {
    _id: string;
    videotitle: string;
    filepath: string;
  };
}

export default function VideoPlayer({ video }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/+$/, "");

  const videoUrl = video?.filepath?.startsWith("http")
    ? video.filepath
    : `${backendUrl}/${video?.filepath?.replace(/^\/+/, "").replace(/\\/g, "/")}`;

  useEffect(() => {
    videoRef.current?.load();
  }, [videoUrl]);

  return (
    <div className="aspect-video bg-black rounded-lg overflow-hidden">
      <video
        ref={videoRef}
        key={video?._id}
        className="w-full h-full"
        controls
        playsInline
        preload="metadata"
      >
        <source src={videoUrl} type="video/mp4" />
        Your browser does not support the video tag.
      </video>
    </div>
  );
}
