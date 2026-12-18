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
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hourCycle: "h23",
    }).format(new Date()),
  );

  return hour >= 5 && hour < 12 ? "light" : "dark";
};

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useUser();

  const [theme, setThemeState] = useState<Theme>("dark");
  const [loaded, setLoaded] = useState(false);

  const userId = user?._id ?? null;
  const themePreference = user?.themePreference;
  const themeManuallySet = user?.themeManuallySet === true;

  // Load the saved preference or calculate the automatic theme.
  useEffect(() => {
    if (
      userId &&
      themeManuallySet &&
      (themePreference === "light" || themePreference === "dark")
    ) {
      setThemeState(themePreference);
    } else {
      setThemeState(getAutomaticTheme());
    }

    setLoaded(true);
  }, [userId, themePreference, themeManuallySet]);

  // Apply the theme to the document.
  useEffect(() => {
    if (!loaded) return;

    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme, loaded]);

  // Automatically update the theme every minute.
  useEffect(() => {
    if (!loaded || themeManuallySet) return;

    const updateAutomaticTheme = () => {
      const automaticTheme = getAutomaticTheme();

      setThemeState((currentTheme) =>
        currentTheme === automaticTheme ? currentTheme : automaticTheme,
      );
    };

    updateAutomaticTheme();

    const interval = window.setInterval(updateAutomaticTheme, 60 * 1000);

    return () => window.clearInterval(interval);
  }, [loaded, themeManuallySet]);

  // Save manually selected themes.
  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);

    if (userId) {
      axiosInstance
        .patch(`/user/update/${userId}`, {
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
