import {
  Home,
  Compass,
  PlaySquare,
  Clock,
  ThumbsUp,
  History,
  User,
  Download,
  Crown,
  Receipt,
  Video,
} from "lucide-react";
import Link from "next/link";
import React, { useState } from "react";
import { Button } from "./ui/button";
import Channeldialogue from "./channeldialogue";
import { useUser } from "@/lib/AuthContext";

const Sidebar = () => {
  const { user } = useUser();
  const [isdialogeopen, setisdialogeopen] = useState(false);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col bg-background text-foreground border-r border-border min-h-screen p-2">
        <nav className="space-y-1">
          <Link href="/">
            <Button
              variant="ghost"
              className="w-full justify-start text-foreground"
            >
              <Home className="w-5 h-5 mr-3" />
              Home
            </Button>
          </Link>

          <Link href="/explore">
            <Button
              variant="ghost"
              className="w-full justify-start text-foreground"
            >
              <Compass className="w-5 h-5 mr-3" />
              Explore
            </Button>
          </Link>

          <Link href="/subscription">
            <Button
              variant="ghost"
              className="w-full justify-start text-foreground"
            >
              <PlaySquare className="w-5 h-5 mr-3" />
              Subscriptions
            </Button>
          </Link>

          {user && (
            <div className="border-t border-border pt-2 mt-2">
              <Link href="/meeting">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <Video className="w-5 h-5 mr-3" />
                  Meetings
                </Button>
              </Link>

              <Link href="/history">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <History className="w-5 h-5 mr-3" />
                  History
                </Button>
              </Link>

              <Link href="/liked">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <ThumbsUp className="w-5 h-5 mr-3" />
                  Liked videos
                </Button>
              </Link>

              <Link href="/watch-later">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <Clock className="w-5 h-5 mr-3" />
                  Watch later
                </Button>
              </Link>

              <Link href="/membership">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <Crown className="w-5 h-5 mr-3" />
                  Membership
                </Button>
              </Link>

              <Link href="/billing-history">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <Receipt className="w-5 h-5 mr-3" />
                  Billing History
                </Button>
              </Link>

              <Link href="/downloads">
                <Button
                  variant="ghost"
                  className="w-full justify-start text-foreground"
                >
                  <Download className="w-5 h-5 mr-3" />
                  Downloads
                </Button>
              </Link>

              {user?.channelname ? (
                <Link href={`/channel/${user.id}`}>
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-foreground"
                  >
                    <User className="w-5 h-5 mr-3" />
                    Your channel
                  </Button>
                </Link>
              ) : (
                <div className="px-2 py-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => setisdialogeopen(true)}
                  >
                    Create Channel
                  </Button>
                </div>
              )}
            </div>
          )}
        </nav>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-border bg-background px-1 pt-2 pb-[env(safe-area-inset-bottom)] shadow-lg">
        <Link
          href="/"
          className="flex flex-col items-center gap-1 min-w-0 py-1 text-foreground"
        >
          <Home className="h-5 w-5" />
          <span className="text-[10px]">Home</span>
        </Link>

        <Link
          href="/explore"
          className="flex flex-col items-center gap-1 min-w-0 py-1 text-foreground"
        >
          <Compass className="h-5 w-5" />
          <span className="text-[10px]">Explore</span>
        </Link>

        <Link
          href="/subscription"
          className="flex flex-col items-center gap-1 min-w-0 py-1 text-foreground"
        >
          <PlaySquare className="h-5 w-5" />
          <span className="text-[10px]">Subscriptions</span>
        </Link>

        {user && (
          <>
            <Link
              href="/meeting"
              className="flex flex-col items-center gap-1 min-w-0 py-1 text-foreground"
            >
              <Video className="h-5 w-5" />
              <span className="text-[10px]">Meetings</span>
            </Link>

            <Link
              href="/history"
              className="flex flex-col items-center gap-1 min-w-0 py-1 text-foreground"
            >
              <History className="h-5 w-5" />
              <span className="text-[10px]">History</span>
            </Link>
          </>
        )}
      </nav>

      <Channeldialogue
        isopen={isdialogeopen}
        onclose={() => setisdialogeopen(false)}
        mode="create"
      />
    </>
  );
};

export default Sidebar;
