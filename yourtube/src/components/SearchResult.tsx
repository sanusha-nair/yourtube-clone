import React, { useEffect, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import axiosInstance from "@/lib/axiosinstance";

const SearchResult = ({ query }: any) => {
  const [video, setvideos] = useState<any[]>([]);
  const [loading, setloading] = useState(true);
  const [error, seterror] = useState("");

  useEffect(() => {
    const fetchvideos = async () => {
      if (!query.trim()) {
        setvideos([]);
        setloading(false);
        return;
      }

      try {
        setloading(true);
        seterror("");

        const response = await axiosInstance.get("/video/getall");
        console.log("SEARCH QUERY:", query);
        console.log("ALL VIDEOS:", response.data);
        const allVideos = Array.isArray(response.data) ? response.data : [];

        const results = allVideos.filter(
          (vid: any) =>
            vid.videotitle?.toLowerCase().includes(query.toLowerCase()) ||
            vid.videochanel?.toLowerCase().includes(query.toLowerCase()),
        );
        console.log("FILTERED RESULTS:", results);

        setvideos(results);
      } catch (error) {
        console.log("Search error:", error);
        seterror("Unable to load search results. Please try again.");
      } finally {
        setloading(false);
      }
    };

    fetchvideos();
  }, [query]);

  if (!query.trim()) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">
          Enter a search term to find videos and channels.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-12">
        <p>Loading search results...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  if (video.length === 0) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold mb-2">No results found</h2>
        <p className="text-gray-600">Try different keywords.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        {video.map((vid: any) => (
          <div key={vid._id} className="flex gap-4 group">
            <Link href={`/watch/${vid._id}`} className="flex-shrink-0">
              <div className="relative w-80 aspect-video bg-gray-100 rounded-lg overflow-hidden">
                <video
                  src={
                    vid.filepath?.startsWith("http")
                      ? vid.filepath
                      : `${process.env.NEXT_PUBLIC_BACKEND_URL}/${vid.filepath?.replace(/\\/g, "/")}`
                  }
                  preload="metadata"
                  muted
                />
              </div>
            </Link>

            <div className="flex-1 min-w-0 py-1">
              <Link href={`/watch/${vid._id}`}>
                <h3 className="font-medium text-lg line-clamp-2 group-hover:text-blue-600 mb-2">
                  {vid.videotitle}
                </h3>
              </Link>

              <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                <span>{(vid.views || 0).toLocaleString()} views</span>
                <span>•</span>
                <span>
                  {vid.createdAt &&
                    formatDistanceToNow(new Date(vid.createdAt), {
                      addSuffix: true,
                    })}
                </span>
              </div>

              <Link
                href={`/channel/${vid.uploader}`}
                className="flex items-center gap-2 mb-2 hover:text-blue-600"
              >
                <Avatar className="w-6 h-6">
                  <AvatarFallback className="text-xs">
                    {vid.videochanel?.[0] || "U"}
                  </AvatarFallback>
                </Avatar>

                <span className="text-sm text-gray-600">{vid.videochanel}</span>
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className="text-center py-8">
        <p className="text-gray-600">
          Showing {video.length} results for "{query}"
        </p>
      </div>
    </div>
  );
};

export default SearchResult;
