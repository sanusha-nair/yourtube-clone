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
    <Link href={`/watch/${video?._id}`} className="group block min-w-0">
      <div className="space-y-2 sm:space-y-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
          {video?.isPremium && video?.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt={video.videotitle}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <video
              src={videoUrl}
              className="h-full w-full object-cover"
              preload="metadata"
              muted
            />
          )}

          {actualDuration > 0 && (
            <div className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-1 text-[10px] sm:text-xs text-white">
              {formatDuration(actualDuration)}
            </div>
          )}
        </div>

        <div className="flex gap-2 sm:gap-3">
          <Avatar className="h-8 w-8 sm:h-9 sm:w-9 shrink-0">
            <AvatarFallback className="text-xs sm:text-sm">
              {video?.videochanel?.[0] || "U"}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[13px] sm:text-sm font-semibold leading-snug group-hover:text-blue-600">
              {video?.videotitle}
            </h3>

            <p className="mt-1 truncate text-xs sm:text-sm text-gray-600 dark:text-gray-400">
              {video?.videochanel}
            </p>

            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
              {video?.views?.toLocaleString() || 0} views ·{" "}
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
