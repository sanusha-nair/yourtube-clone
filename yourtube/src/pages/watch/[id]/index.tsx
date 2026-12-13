import Comments from "@/components/Comments";
import RelatedVideos from "@/components/RelatedVideos";
import VideoInfo from "@/components/VideoInfo";
import Videopplayer from "@/components/Videopplayer";
import axiosInstance from "@/lib/axiosinstance";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";

const Index = () => {
  const router = useRouter();
  const { id } = router.query;

  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [relatedVideos, setRelatedVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVideo = async () => {
      if (!router.isReady || typeof id !== "string") return;

      setLoading(true);

      try {
        const res = await axiosInstance.get("/video/getall");
        const allVideos = res.data || [];

        const currentVideo = allVideos.find((vid: any) => vid._id === id);

        setSelectedVideo(currentVideo || null);
        setRelatedVideos(allVideos.filter((vid: any) => vid._id !== id));
      } catch (error) {
        console.error("Error fetching video:", error);
        setSelectedVideo(null);
        setRelatedVideos([]);
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [id, router.isReady]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground p-4">
        Loading...
      </div>
    );
  }

  if (!selectedVideo) {
    return (
      <div className="min-h-screen bg-background text-foreground p-4">
        Video not found or you don't have access to it.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-7xl mx-auto p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Videopplayer
              video={selectedVideo}
              nextVideo={relatedVideos[0] || null}
            />

            <VideoInfo video={selectedVideo} />

            <Comments videoId={id} />
          </div>

          <div className="space-y-4">
            <RelatedVideos videos={relatedVideos} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
