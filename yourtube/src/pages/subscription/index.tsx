import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";

import VideoCard from "@/components/videocard";

export default function Subscription() {
  const { user } = useUser();
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVideos = async () => {
      if (!user?._id) {
        setLoading(false);
        return;
      }

      try {
        const subscriptions = await axiosInstance.get(
          `/user/subscriptions/${user._id}`,
        );

        const channelIds = subscriptions.data.map(
          (channel: any) => channel._id,
        );

        const response = await axiosInstance.get("/video/getall");

        const filtered = response.data.filter((video: any) =>
          channelIds.includes(video.uploader),
        );

        setVideos(filtered);
      } catch (error) {
        console.error("Error fetching subscription videos:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchVideos();
  }, [user?._id]);

  return (
    <main className="flex-1 p-6">
      <h1 className="text-2xl font-bold mb-6">Subscriptions</h1>

      {loading ? (
        <p>Loading...</p>
      ) : videos.length === 0 ? (
        <p className="text-gray-500">
          No videos from your subscribed channels yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video: any) => (
            <VideoCard key={video._id} video={video} />
          ))}
        </div>
      )}
    </main>
  );
}
