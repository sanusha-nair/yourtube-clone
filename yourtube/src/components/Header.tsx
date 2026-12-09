import { Bell, Menu, Mic, Search, User, VideoIcon } from "lucide-react";
import React, { useState } from "react";
import { Button } from "./ui/button";
import Link from "next/link";
import { Input } from "./ui/input";
import { useTheme } from "@/context/ThemeContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import Channeldialogue from "./channeldialogue";
import { useRouter } from "next/router";
import { useUser } from "@/lib/AuthContext";

const Header = () => {
  const { user, pendingOTP, logout, handlegooglesignin, verifyOTP } = useUser();

  const { theme, setTheme } = useTheme();

  const [searchQuery, setSearchQuery] = useState("");
  const [isdialogeopen, setisdialogeopen] = useState(false);
  const [dialogMode, setDialogMode] = useState("create");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [verifying, setVerifying] = useState(false);

  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();

    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleKeypress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch(e);
    }
  };

  const openCreateDialogue = () => {
    setDialogMode("create");
    setisdialogeopen(true);
  };

  const openEditDialogue = () => {
    setDialogMode("edit");
    setisdialogeopen(true);
  };

  const handleOTPVerification = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!/^\d{6}$/.test(otp)) {
      setOtpError("Enter a valid 6-digit OTP.");
      return;
    }

    try {
      setVerifying(true);
      setOtpError("");

      await verifyOTP(otp);
      setOtp("");
    } catch (error: any) {
      setOtpError(
        error.response?.data?.message || "OTP verification failed. Try again.",
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <>
      <header className="flex items-center justify-between px-4 py-2 bg-background text-foreground border-b border-border">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" className="text-foreground">
            <Menu className="w-6 h-6" />
          </Button>

          <Link href="/" className="flex items-center gap-1 text-foreground">
            <div className="bg-red-600 p-1 rounded">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 23.498 6.186zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </div>

            <span className="text-xl font-medium">YourTube</span>
            <span className="text-xs text-muted-foreground ml-1">IN</span>
          </Link>
        </div>

        <form
          onSubmit={handleSearch}
          className="flex items-center gap-2 flex-1 max-w-2xl mx-4"
        >
          <div className="flex flex-1">
            <Input
              type="search"
              placeholder="Search"
              value={searchQuery}
              onKeyDown={handleKeypress}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-l-full border-r-0 bg-background text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
            />

            <Button
              type="submit"
              className="rounded-r-full px-6 bg-secondary hover:bg-accent text-foreground border border-l-0 border-border"
            >
              <Search className="w-5 h-5" />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-foreground"
          >
            <Mic className="w-5 h-5" />
          </Button>
        </form>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Button variant="ghost" size="icon" className="text-foreground">
                <VideoIcon className="w-6 h-6" />
              </Button>

              <Button variant="ghost" size="icon" className="text-foreground">
                <Bell className="w-6 h-6" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-8 w-8 rounded-full"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.image} />
                      <AvatarFallback>{user.name?.[0] || "U"}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  className="w-56 bg-popover text-popover-foreground"
                  align="end"
                  forceMount
                >
                  {user?.channelname ? (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href={`/channel/${user?._id}`}>Your channel</Link>
                      </DropdownMenuItem>

                      <DropdownMenuItem onClick={openEditDialogue}>
                        Edit channel
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <div className="px-2 py-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={openCreateDialogue}
                      >
                        Create Channel
                      </Button>
                    </div>
                  )}

                  <DropdownMenuItem asChild>
                    <Link href="/history">History</Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link href="/liked">Liked videos</Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <Link href="/watch-later">Watch later</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/security">Account Security</Link>
                  </DropdownMenuItem>

                  {user?.role === "admin" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/admin">Admin Dashboard</Link>
                      </DropdownMenuItem>
                    </>
                  )}

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    onSelect={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                  >
                    Switch to {theme === "dark" ? "Light" : "Dark"} mode
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={logout}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Button
              className="flex items-center gap-2"
              onClick={handlegooglesignin}
            >
              <User className="w-4 h-4" />
              Sign in
            </Button>
          )}
        </div>

        <Channeldialogue
          isopen={isdialogeopen}
          onclose={() => setisdialogeopen(false)}
          mode={dialogMode}
        />
      </header>

      {pendingOTP && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-background p-6 text-foreground shadow-xl">
            <h2 className="text-xl font-semibold">Verify your login</h2>

            <p className="mt-2 text-sm text-muted-foreground">
              A 6-digit verification code has been sent to{" "}
              <strong className="text-foreground">
                {pendingOTP.emailMasked}
              </strong>
              .
            </p>

            <form onSubmit={handleOTPVerification} className="mt-6 space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Enter verification code
                </label>

                <Input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setOtpError("");
                  }}
                  className="bg-background text-center text-xl tracking-[0.5em]"
                />
              </div>

              {otpError && <p className="text-sm text-red-500">{otpError}</p>}

              <Button
                type="submit"
                className="w-full"
                disabled={verifying || otp.length !== 6}
              >
                {verifying ? "Verifying..." : "Verify and sign in"}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={verifying}
                onClick={logout}
              >
                Cancel login
              </Button>
            </form>

            <p className="mt-4 text-xs text-muted-foreground">
              The verification code expires after 10 minutes.
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
