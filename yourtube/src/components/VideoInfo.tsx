import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import {
  Clock,
  Download,
  MoreHorizontal,
  Share,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

const VideoInfo = ({ video }: any) => {
  const [likes, setlikes] = useState(video.Like || 0);
  const [dislikes, setDislikes] = useState(video.Dislike || 0);
  const [isLiked, setIsLiked] = useState(false);
  const [isDisliked, setIsDisliked] = useState(false);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [isWatchLater, setIsWatchLater] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState("");

  const { user } = useUser();

  useEffect(() => {
    setlikes(video.Like || 0);
    setDislikes(video.Dislike || 0);
    setIsLiked(false);
    setIsDisliked(false);
    setDownloadMessage("");
  }, [video]);

  useEffect(() => {
    const handleviews = async () => {
      if (user) {
        try {
          await axiosInstance.post(`/history/${video._id}`, {
            userId: user?._id,
          });
        } catch (error) {
          console.log(error);
        }
      } else {
        try {
          await axiosInstance.post(`/history/views/${video?._id}`);
        } catch (error) {
          console.log(error);
        }
      }
    };

    handleviews();
  }, [user, video._id]);

  const handleReaction = async (reaction: "like" | "dislike") => {
    if (!user) {
      alert("Please login to react to this video");
      return;
    }

    try {
      const res = await axiosInstance.post(`/like/${video._id}`, {
        userId: user._id,
        reaction,
      });

      const newReaction = res.data.reaction;

      if (newReaction === "like") {
        if (isDisliked) {
          setDislikes((prev: number) => prev - 1);
          setIsDisliked(false);
        }

        if (!isLiked) {
          setlikes((prev: number) => prev + 1);
          setIsLiked(true);
        }
      } else if (newReaction === "dislike") {
        if (isLiked) {
          setlikes((prev: number) => prev - 1);
          setIsLiked(false);
        }

        if (!isDisliked) {
          setDislikes((prev: number) => prev + 1);
          setIsDisliked(true);
        }
      } else {
        if (isLiked) {
          setlikes((prev: number) => prev - 1);
          setIsLiked(false);
        }

        if (isDisliked) {
          setDislikes((prev: number) => prev - 1);
          setIsDisliked(false);
        }
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleLike = () => handleReaction("like");
  const handleDislike = () => handleReaction("dislike");

  const handleWatchLater = async () => {
    if (!user) {
      alert("Please login first");
      return;
    }

    try {
      const res = await axiosInstance.post(`/watch/${video._id}`, {
        userId: user?._id,
      });

      if (res.data.watchlater) {
        setIsWatchLater(!isWatchLater);
      } else {
        setIsWatchLater(false);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleDownload = async () => {
    if (!user) {
      alert("Please login to download this video");
      return;
    }

    if (downloading) return;

    try {
      setDownloading(true);
      setDownloadMessage("");

      const response = await axiosInstance.get(`/download/${video._id}`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data], {
        type: video.filetype || "video/mp4",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = video.filename || "video.mp4";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);

      setDownloadMessage("Download started");
    } catch (error: any) {
      if (error.response?.data instanceof Blob) {
        const errorData = await error.response.data.text();

        try {
          const parsedError = JSON.parse(errorData);
          setDownloadMessage(parsedError.message || "Download failed");
        } catch {
          setDownloadMessage("Download failed");
        }
      } else {
        setDownloadMessage(error.response?.data?.message || "Download failed");
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: video.videotitle,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setDownloadMessage("Video link copied");
      }
    } catch (error) {
      console.log("Share cancelled or failed:", error);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-3 sm:space-y-4 text-foreground">
      <h1 className="break-words text-lg font-semibold leading-snug sm:text-xl">
        {video.videotitle}
      </h1>

      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Avatar className="h-9 w-9 shrink-0 sm:h-10 sm:w-10">
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {video.videochanel?.[0] || "U"}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-medium text-foreground sm:text-base">
              {video.videochanel}
            </h3>
            <p className="text-xs text-muted-foreground sm:text-sm">
              1.2M subscribers
            </p>
          </div>

          <Button className="ml-auto shrink-0 rounded-full px-4 text-xs sm:ml-2 sm:text-sm">
            Subscribe
          </Button>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <div className="flex shrink-0 items-center rounded-full bg-secondary text-secondary-foreground">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-l-full px-3"
              onClick={handleLike}
            >
              <ThumbsUp
                className={`mr-1.5 h-4 w-4 sm:h-5 sm:w-5 ${isLiked ? "fill-current" : ""}`}
              />
              <span className="text-xs sm:text-sm">
                {likes.toLocaleString()}
              </span>
            </Button>

            <div className="h-5 w-px bg-border" />

            <Button
              variant="ghost"
              size="sm"
              className="rounded-r-full px-3"
              onClick={handleDislike}
            >
              <ThumbsDown
                className={`h-4 w-4 sm:h-5 sm:w-5 ${isDisliked ? "fill-current" : ""}`}
              />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className={`rounded-full bg-secondary px-3 text-secondary-foreground hover:bg-accent ${
              isWatchLater ? "text-primary" : ""
            }`}
            onClick={handleWatchLater}
          >
            <Clock className="mr-1.5 h-4 w-4" />
            <span className="text-xs sm:text-sm">
              {isWatchLater ? "Saved" : "Watch Later"}
            </span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="rounded-full bg-secondary px-3 text-secondary-foreground hover:bg-accent"
            onClick={handleShare}
          >
            <Share className="mr-1.5 h-4 w-4" />
            <span className="text-xs sm:text-sm">Share</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="rounded-full bg-secondary px-3 text-secondary-foreground hover:bg-accent"
            onClick={handleDownload}
            disabled={downloading}
          >
            <Download className="mr-1.5 h-4 w-4" />
            <span className="text-xs sm:text-sm">
              {downloading ? "Downloading..." : "Download"}
            </span>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full bg-secondary text-secondary-foreground hover:bg-accent"
          >
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {downloadMessage && (
        <p className="text-xs text-muted-foreground sm:text-sm">
          {downloadMessage}
        </p>
      )}

      <div className="rounded-xl bg-secondary p-3 text-secondary-foreground sm:p-4">
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium sm:text-sm">
          <span>{(video.views || 0).toLocaleString()} views</span>
          <span>
            {video.createdAt
              ? formatDistanceToNow(new Date(video.createdAt))
              : "Recently"}{" "}
            ago
          </span>
        </div>

        <div
          className={`break-words text-xs leading-relaxed sm:text-sm ${
            showFullDescription ? "" : "line-clamp-3"
          }`}
        >
          <p>
            Sample video description. This would contain the actual video
            description from the database.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="mt-2 h-auto p-0 text-xs font-semibold sm:text-sm"
          onClick={() => setShowFullDescription(!showFullDescription)}
        >
          {showFullDescription ? "Show less" : "Show more"}
        </Button>
      </div>
    </div>
  );
};

export default VideoInfo;
