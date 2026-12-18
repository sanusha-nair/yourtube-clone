import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback } from "./ui/avatar";

type VideoCardProps = {
  video: any;
};

export default function VideoCard({ video }: VideoCardProps) {
  const [actualDuration, setActualDuration] = useState(0);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/+$/, "");

  const videoUrl = video?.filepath?.startsWith("http")
    ? video.filepath
    : `${backendUrl}/${video?.filepath?.replace(/^\/+/, "").replace(/\\/g, "/")}`;

  useEffect(() => {
    if (video?.duration > 0) {
      setActualDuration(video.duration);
      return;
    }

    const metadataVideo = document.createElement("video");
    metadataVideo.preload = "metadata";
    metadataVideo.src = videoUrl;

    const handleMetadata = () => {
      if (Number.isFinite(metadataVideo.duration)) {
        setActualDuration(metadataVideo.duration);
      }
    };

    metadataVideo.addEventListener("loadedmetadata", handleMetadata);
    metadataVideo.load();

    return () => {
      metadataVideo.removeEventListener("loadedmetadata", handleMetadata);
      metadataVideo.src = "";
    };
  }, [video?.duration, videoUrl]);

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  };

  return (
    <Link href={`/watch/${video?._id}`} className="group">
      <div className="space-y-3">
        <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-100">
          {video?.isPremium && video?.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt={video.videotitle}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          ) : (
            <video
              src={videoUrl}
              className="w-full h-full object-cover"
              preload="metadata"
              muted
            />
          )}

          {actualDuration > 0 && (
            <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1 rounded">
              {formatDuration(actualDuration)}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Avatar className="w-9 h-9 flex-shrink-0">
            <AvatarFallback>{video?.videochanel?.[0] || "U"}</AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-sm line-clamp-2 group-hover:text-blue-600">
              {video?.videotitle}
            </h3>

            <p className="text-sm text-gray-600 mt-1">{video?.videochanel}</p>

            <p className="text-sm text-gray-600">
              {video?.views?.toLocaleString() || 0} views •{" "}
              {video?.createdAt
                ? formatDistanceToNow(new Date(video.createdAt))
                : "Recently"}{" "}
              ago
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
