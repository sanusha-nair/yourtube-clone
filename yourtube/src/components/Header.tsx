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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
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
      setMobileSearchOpen(false);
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
      <header className="sticky top-0 z-50 flex w-full items-center justify-between gap-2 border-b border-border bg-background px-2 py-2 text-foreground sm:px-4">
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-8 text-foreground sm:w-9"
          >
            <Menu className="h-5 w-5 sm:h-6 sm:w-6" />
          </Button>

          <Link href="/" className="flex items-center gap-1 text-foreground">
            <div className="rounded bg-red-600 p-1">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 23.498 6.186zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </div>

            <span className="text-base font-semibold sm:text-xl">YourTube</span>
            <span className="ml-0.5 text-[10px] text-muted-foreground sm:ml-1 sm:text-xs">
              IN
            </span>
          </Link>
        </div>

        <form
          onSubmit={handleSearch}
          className="mx-2 hidden max-w-2xl flex-1 items-center gap-2 sm:flex"
        >
          <div className="flex min-w-0 flex-1">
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
              className="rounded-r-full border border-l-0 border-border bg-secondary px-4 text-foreground hover:bg-accent sm:px-6"
            >
              <Search className="h-5 w-5" />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-foreground"
            type="button"
          >
            <Mic className="h-5 w-5" />
          </Button>
        </form>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="icon"
            type="button"
            className="h-9 w-9 text-foreground sm:hidden"
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
          >
            <Search className="h-5 w-5" />
          </Button>

          {user ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="hidden text-foreground sm:flex"
              >
                <VideoIcon className="h-6 w-6" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="hidden text-foreground sm:flex"
              >
                <Bell className="h-6 w-6" />
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-9 w-9 rounded-full p-0"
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
              className="flex h-9 items-center gap-1 px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm"
              onClick={handlegooglesignin}
            >
              <User className="h-4 w-4" />
              Sign in
            </Button>
          )}
        </div>
      </header>

      {mobileSearchOpen && (
        <form
          onSubmit={handleSearch}
          className="flex items-center gap-2 border-b border-border bg-background p-3 sm:hidden"
        >
          <Input
            type="search"
            autoFocus
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-w-0 flex-1 rounded-full bg-background"
          />

          <Button type="submit" size="icon" className="shrink-0 rounded-full">
            <Search className="h-5 w-5" />
          </Button>
        </form>
      )}

      <Channeldialogue
        isopen={isdialogeopen}
        onclose={() => setisdialogeopen(false)}
        mode={dialogMode}
      />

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
