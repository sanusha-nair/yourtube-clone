import { createContext, useContext, useEffect, useState } from "react";
import { useUser } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";

type Theme = "light" | "dark";

type ThemeContextType = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const getAutomaticTheme = (): Theme => {
  const hour = new Date().toLocaleString("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  });

  const currentHour = Number(hour);

  return currentHour >= 5 && currentHour < 12 ? "light" : "dark";
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useUser();

  const [theme, setThemeState] = useState<Theme>("dark");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user?._id) {
      const savedTheme = localStorage.getItem("theme") as Theme | null;

      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
      } else {
        setThemeState(getAutomaticTheme());
      }

      setLoaded(true);
      return;
    }

    const savedPreference = user.themePreference;

    if (
      user.themeManuallySet &&
      (savedPreference === "light" || savedPreference === "dark")
    ) {
      setThemeState(savedPreference);
    } else {
      const automaticTheme = getAutomaticTheme();
      setThemeState(automaticTheme);

      axiosInstance
        .patch(`/user/update/${user._id}`, {
          themePreference: automaticTheme,
          themeManuallySet: false,
        })
        .catch((error) => {
          console.error("Unable to save automatic theme:", error);
        });
    }

    setLoaded(true);
  }, [user?._id]);

  useEffect(() => {
    if (!loaded) return;

    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme, loaded]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);

    if (user?._id) {
      axiosInstance
        .patch(`/user/update/${user._id}`, {
          themePreference: newTheme,
          themeManuallySet: true,
        })
        .catch((error) => {
          console.error("Unable to save theme preference:", error);
        });
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
};
