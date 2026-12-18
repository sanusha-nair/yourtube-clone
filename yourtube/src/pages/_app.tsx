import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import { Toaster } from "@/components/ui/sonner";
import "../styles/globals.css";
import "@livekit/components-styles";
import type { AppProps } from "next/app";
import { UserProvider } from "../lib/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import { useRouter } from "next/router";

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const isMeetingPage = router.pathname.startsWith("/meeting");

  return (
    <UserProvider>
      <ThemeProvider>
        <div className="min-h-screen bg-background text-foreground">
          <Toaster />

          {isMeetingPage ? (
            <Component {...pageProps} />
          ) : (
            <>
              <Header />
              <div className="flex">
                <Sidebar />
                <Component {...pageProps} />
              </div>
            </>
          )}
        </div>
      </ThemeProvider>
    </UserProvider>
  );
}
