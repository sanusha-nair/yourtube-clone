import ChannelHeader from "@/components/ChannelHeader";
import Channeltabs from "@/components/Channeltabs";
import ChannelVideos from "@/components/ChannelVideos";
import VideoUploader from "@/components/VideoUploader";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useState } from "react";

const Index = () => {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useUser();

  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchVideos = useCallback(async () => {
    if (!id || typeof id !== "string") return;

    try {
      const res = await axiosInstance.get("/video/getall");

      const channelVideos = res.data.filter(
        (video: any) => video.uploader === id,
      );

      setVideos(channelVideos);
    } catch (error) {
      console.log("Error fetching channel videos:", error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  return (
    <div className="flex-1 min-h-screen bg-white">
      <div className="max-w-full mx-auto">
        <ChannelHeader channel={user} user={user} />
        <Channeltabs />

        <div className="px-4 pb-8">
          <VideoUploader
            channelId={id}
            channelName={user?.channelname}
            onUploadSuccess={fetchVideos}
          />
        </div>

        <div className="px-4 pb-8">
          {loading ? (
            <p>Loading videos...</p>
          ) : (
            <ChannelVideos videos={videos} />
          )}
        </div>
      </div>
    </div>
  );
};

export default Index;
