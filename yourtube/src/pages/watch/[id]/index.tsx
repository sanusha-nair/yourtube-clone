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
      <div className="min-h-screen bg-background p-4 text-sm text-foreground sm:text-base">
        Loading video...
      </div>
    );
  }

  if (!selectedVideo) {
    return (
      <div className="min-h-screen bg-background p-4 text-sm text-foreground sm:text-base">
        Video not found or you don't have access to it.
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-background text-foreground">
      <div className="mx-auto w-full max-w-7xl px-2 py-3 pb-24 sm:px-4 sm:py-4 md:pb-4 lg:px-6">
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
          <div className="min-w-0 space-y-4 lg:col-span-2">
            <div className="w-full min-w-0 overflow-hidden rounded-xl">
              <Videopplayer
                video={selectedVideo}
                nextVideo={relatedVideos[0] || null}
              />
            </div>

            <div className="min-w-0">
              <VideoInfo video={selectedVideo} />
            </div>

            <div className="min-w-0">
              <Comments videoId={id} />
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <RelatedVideos videos={relatedVideos} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
