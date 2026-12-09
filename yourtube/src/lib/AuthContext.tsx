import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  createContext,
  useState,
  useEffect,
  useContext,
  type ReactNode,
} from "react";
import { provider, auth } from "./firebase";
import axiosInstance from "./axiosinstance";

type User = {
  _id: string;
  themePreference?: "light" | "dark" | null;
  themeManuallySet?: boolean;
  [key: string]: any;
};

type PendingOTP = {
  challengeId: string;
  emailMasked: string;
};

type UserContextType = {
  user: User | null;
  pendingOTP: PendingOTP | null;
  login: (userdata: User) => void;
  logout: () => Promise<void>;
  handlegooglesignin: () => Promise<void>;
  verifyOTP: (otp: string) => Promise<void>;
};

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [pendingOTP, setPendingOTP] = useState<PendingOTP | null>(null);

  const login = (userdata: User) => {
    setUser(userdata);
    localStorage.setItem("user", JSON.stringify(userdata));
  };

  const logout = async () => {
    setUser(null);
    setPendingOTP(null);
    localStorage.removeItem("user");

    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error during sign out:", error);
    }
  };

  const handlegooglesignin = async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Google sign-in error:", error);
    }
  };

  const verifyOTP = async (otp: string) => {
    if (!pendingOTP) {
      throw new Error("No pending login verification found.");
    }

    try {
      const response = await axiosInstance.post("/user/verify-otp", {
        challengeId: pendingOTP.challengeId,
        otp,
      });

      setPendingOTP(null);
      login(response.data.result);
    } catch (error) {
      console.error("OTP verification failed:", error);
      throw error;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseuser) => {
      if (firebaseuser) {
        try {
          const response = await axiosInstance.post("/user/login", {});

          if (response.data.requiresOTP) {
            setPendingOTP({
              challengeId: response.data.challengeId,
              emailMasked: response.data.emailMasked,
            });

            setUser(null);
            localStorage.removeItem("user");
            return;
          }

          setPendingOTP(null);
          login(response.data.result);
        } catch (error) {
          console.error("Backend login error:", error);
          setPendingOTP(null);
          await logout();
        }
      } else {
        setUser(null);
        setPendingOTP(null);
        localStorage.removeItem("user");
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <UserContext.Provider
      value={{
        user,
        pendingOTP,
        login,
        logout,
        handlegooglesignin,
        verifyOTP,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);

  if (!context) {
    throw new Error("useUser must be used inside UserProvider");
  }

  return context;
};
