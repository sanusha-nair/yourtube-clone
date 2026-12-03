"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Download } from "lucide-react";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";

export default function DownloadsContent() {
  const [downloads, setDownloads] = useState<any[]>([]);
  const [quota, setQuota] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { user } = useUser();

  useEffect(() => {
    if (user) {
      loadDownloads();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadDownloads = async () => {
    try {
      const [historyResponse, quotaResponse] = await Promise.all([
        axiosInstance.get("/download/history/my"),
        axiosInstance.get("/download/quota/my"),
      ]);

      setDownloads(historyResponse.data);
      setQuota(quotaResponse.data);
    } catch (error) {
      console.error("Error loading downloads or quota:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (size: string) => {
    const bytes = Number(size);

    if (!bytes || isNaN(bytes)) return "Unknown size";

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(2)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getThumbnail = (video: any) => {
    if (!video) return null;

    if (video.thumbnail_url) return video.thumbnail_url;
    if (video.thumbnailUrl) return video.thumbnailUrl;
    if (video.thumbnail) return video.thumbnail;

    const filepath = video.filepath;

    if (!filepath || !filepath.includes("/video/upload/")) {
      return null;
    }

    return filepath
      .replace("/video/upload/", "/video/upload/so_1,w_640,h_360,c_fill/")
      .replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg");
  };

  if (loading) {
    return <div>Loading downloads...</div>;
  }

  if (!user) {
    return (
      <div className="text-center py-12">
        <Download className="w-16 h-16 mx-auto text-gray-400 mb-4" />
        <h2 className="text-xl font-semibold mb-2">Your downloaded videos</h2>
        <p className="text-gray-600">Sign in to view your download history.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {quota && (
        <div className="border rounded-lg p-4 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-lg">Download quota</h2>
            <span className="bg-gray-100 px-3 py-1 rounded-full text-sm">
              {quota.plan} Plan
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="border rounded-lg p-3 space-y-2">
              <h3 className="font-medium">Daily quota</h3>
              <p className="text-2xl font-bold">
                {quota.remainingDaily} / {quota.dailyLimit}
              </p>
              <p className="text-xs text-gray-500">Downloads remaining today</p>
              <p className="text-sm text-gray-600">Used: {quota.usedToday}</p>
            </div>

            <div className="border rounded-lg p-3 space-y-2">
              <h3 className="font-medium">Monthly quota</h3>
              <p className="text-2xl font-bold">
                {quota.remainingMonthly} / {quota.monthlyLimit}
              </p>
              <p className="text-xs text-gray-500">
                Downloads remaining this month
              </p>
              <p className="text-sm text-gray-600">
                Used: {quota.usedThisMonth}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <p className="text-sm text-gray-600">{downloads.length} downloads</p>

        {downloads.length === 0 ? (
          <div className="text-center py-12">
            <Download className="w-16 h-16 mx-auto text-gray-400 mb-4" />
            <h2 className="text-xl font-semibold mb-2">No downloads yet</h2>
            <p className="text-gray-600">
              Videos you download will appear here.
            </p>
          </div>
        ) : (
          downloads.map((item) => {
            const thumbnail = getThumbnail(item.videoId);

            return (
              <div
                key={item._id}
                className="flex gap-4 items-start border-b pb-4"
              >
                <Link
                  href={item.videoId ? `/watch/${item.videoId._id}` : "#"}
                  className="relative w-40 aspect-video bg-gray-100 rounded overflow-hidden flex-shrink-0"
                >
                  {thumbnail ? (
                    <img
                      src={thumbnail}
                      alt={item.videoId?.videotitle || "Video thumbnail"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-200">
                      <Download className="w-8 h-8 text-gray-500" />
                    </div>
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  {item.videoId ? (
                    <Link href={`/watch/${item.videoId._id}`}>
                      <h3 className="font-medium text-sm hover:text-blue-600">
                        {item.videoId.videotitle}
                      </h3>
                    </Link>
                  ) : (
                    <h3 className="font-medium text-sm">Video unavailable</h3>
                  )}

                  <p className="text-sm text-gray-600 mt-1">
                    Downloaded:{" "}
                    {format(
                      new Date(item.downloadDate),
                      "dd MMM yyyy, hh:mm a",
                    )}
                  </p>

                  <p className="text-sm text-gray-600">
                    File size: {formatFileSize(item.fileSize)}
                  </p>

                  <p className="text-sm text-gray-600">
                    Plan: {item.subscriptionPlan}
                  </p>

                  <p className="text-sm mt-1">
                    Status:{" "}
                    <span
                      className={
                        item.status === "completed"
                          ? "text-green-600"
                          : item.status === "failed"
                            ? "text-red-600"
                            : "text-yellow-600"
                      }
                    >
                      {item.status}
                    </span>
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
