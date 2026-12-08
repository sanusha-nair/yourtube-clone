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

  return (
    <div className="space-y-4 text-foreground">
      <h1 className="text-xl font-semibold text-foreground">
        {video.videotitle}
      </h1>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="w-10 h-10">
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {video.videochanel?.[0] || "U"}
            </AvatarFallback>
          </Avatar>

          <div>
            <h3 className="font-medium text-foreground">{video.videochanel}</h3>
            <p className="text-sm text-muted-foreground">1.2M subscribers</p>
          </div>

          <Button className="ml-4">Subscribe</Button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-secondary text-secondary-foreground rounded-full">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-l-full"
              onClick={handleLike}
            >
              <ThumbsUp
                className={`w-5 h-5 mr-2 ${isLiked ? "fill-current" : ""}`}
              />
              {likes.toLocaleString()}
            </Button>

            <div className="w-px h-6 bg-border" />

            <Button
              variant="ghost"
              size="sm"
              className="rounded-r-full"
              onClick={handleDislike}
            >
              <ThumbsDown
                className={`w-5 h-5 mr-2 ${isDisliked ? "fill-current" : ""}`}
              />
              {dislikes.toLocaleString()}
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className={`bg-secondary text-secondary-foreground hover:bg-accent rounded-full ${
              isWatchLater ? "text-primary" : ""
            }`}
            onClick={handleWatchLater}
          >
            <Clock className="w-5 h-5 mr-2" />
            {isWatchLater ? "Saved" : "Watch Later"}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="bg-secondary text-secondary-foreground hover:bg-accent rounded-full"
          >
            <Share className="w-5 h-5 mr-2" />
            Share
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="bg-secondary text-secondary-foreground hover:bg-accent rounded-full"
            onClick={handleDownload}
            disabled={downloading}
          >
            <Download className="w-5 h-5 mr-2" />
            {downloading ? "Downloading..." : "Download"}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="bg-secondary text-secondary-foreground hover:bg-accent rounded-full"
          >
            <MoreHorizontal className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {downloadMessage && (
        <p className="text-sm text-muted-foreground">{downloadMessage}</p>
      )}

      <div className="bg-secondary text-secondary-foreground rounded-lg p-4">
        <div className="flex gap-4 text-sm font-medium mb-2">
          <span>{(video.views || 0).toLocaleString()} views</span>
          <span>{formatDistanceToNow(new Date(video.createdAt))} ago</span>
        </div>

        <div className={`text-sm ${showFullDescription ? "" : "line-clamp-3"}`}>
          <p>
            Sample video description. This would contain the actual video
            description from the database.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="mt-2 p-0 h-auto font-medium"
          onClick={() => setShowFullDescription(!showFullDescription)}
        >
          {showFullDescription ? "Show less" : "Show more"}
        </Button>
      </div>
    </div>
  );
};

export default VideoInfo;
