import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

interface RelatedVideosProps {
  videos: Array<{
    _id: string;
    videotitle: string;
    videochanel: string;
    views: number;
    createdAt: string;
    thumbnailUrl?: string;
  }>;
}

export default function RelatedVideos({ videos }: RelatedVideosProps) {
  if (!videos || videos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No related videos available.
      </p>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4">
      {videos.map((video) => (
        <Link
          key={video._id}
          href={`/watch/${video._id}`}
          className="flex items-start gap-2 sm:gap-3 group w-full min-w-0"
        >
          <div className="relative w-32 sm:w-40 md:w-36 lg:w-40 aspect-video bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden shrink-0">
            {video.thumbnailUrl ? (
              <img
                src={video.thumbnailUrl}
                alt={video.videotitle}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
                No thumbnail
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 overflow-hidden">
            <h3 className="font-medium text-xs sm:text-sm leading-snug line-clamp-2 break-words text-foreground group-hover:text-blue-600">
              {video.videotitle}
            </h3>

            <p className="text-[11px] sm:text-xs text-muted-foreground mt-1 truncate">
              {video.videochanel}
            </p>

            <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 leading-relaxed">
              {Number(video.views || 0).toLocaleString()} views
              <span className="mx-1">•</span>
              {formatDistanceToNow(new Date(video.createdAt))} ago
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
