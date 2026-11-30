import React, { useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import axiosInstance from "@/lib/axiosinstance";

const ChannelHeader = ({ channel, user }: any) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const checkSubscription = async () => {
      if (!user?._id || !channel?._id || user._id === channel._id) {
        setIsSubscribed(false);
        return;
      }

      try {
        const response = await axiosInstance.get(
          `/user/subscriptions/${user._id}`,
        );

        const subscribed = response.data.some(
          (item: any) => item._id === channel._id,
        );

        setIsSubscribed(subscribed);
      } catch (error) {
        console.error("Subscription check error:", error);
      }
    };

    checkSubscription();
  }, [user?._id, channel?._id]);

  const handleSubscription = async () => {
    if (!user?._id || !channel?._id || loading) return;

    try {
      setLoading(true);

      const response = await axiosInstance.post(
        `/user/subscribe/${channel._id}`,
        {
          userId: user._id,
        },
      );

      setIsSubscribed(response.data.subscribed);
    } catch (error) {
      console.error("Subscription error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="relative h-32 md:h-48 lg:h-64 bg-gradient-to-r from-blue-400 to-purple-500 overflow-hidden"></div>

      <div className="px-4 py-6">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          <Avatar className="w-20 h-20 md:w-32 md:h-32">
            <AvatarFallback className="text-2xl">
              {channel?.channelname?.[0] || "U"}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 space-y-2">
            <h1 className="text-2xl md:text-4xl font-bold">
              {channel?.channelname}
            </h1>

            <div className="flex flex-wrap gap-4 text-sm text-gray-600">
              <span>
                @
                {channel?.channelname?.toLowerCase().replace(/\s+/g, "") ||
                  "channel"}
              </span>
            </div>

            {channel?.description && (
              <p className="text-sm text-gray-700 max-w-2xl">
                {channel.description}
              </p>
            )}
          </div>

          {user && user?._id !== channel?._id && (
            <div className="flex gap-2">
              <Button
                onClick={handleSubscription}
                disabled={loading}
                variant={isSubscribed ? "outline" : "default"}
                className={
                  isSubscribed ? "bg-gray-100" : "bg-red-600 hover:bg-red-700"
                }
              >
                {loading
                  ? "Please wait..."
                  : isSubscribed
                    ? "Subscribed"
                    : "Subscribe"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChannelHeader;
