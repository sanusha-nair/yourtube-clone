import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axiosinstance";
import { useUser } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";

type LoginActivity = {
  _id: string;
  ipAddress: string;
  browser: string;
  browserVersion: string;
  operatingSystem: string;
  deviceType: string;
  deviceModel: string;
  city: string;
  state: string;
  country: string;
  approximateLocation: string;
  loginTime: string;
  status: string;
};

type LoginAttempt = {
  _id: string;
  attemptType: string;
  reason: string;
  ipAddress: string;
  createdAt: string;
};

type TrustedDevice = {
  _id: string;
  deviceName: string;
  ipAddress: string;
  browser: string;
  operatingSystem: string;
  deviceType: string;
  city: string;
  state: string;
  country: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
};

const SecurityPage = () => {
  const { user, logout } = useUser();

  const [history, setHistory] = useState<LoginActivity[]>([]);
  const [attempts, setAttempts] = useState<LoginAttempt[]>([]);
  const [devices, setDevices] = useState<TrustedDevice[]>([]);
  const [currentDeviceId, setCurrentDeviceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSecurityData = async () => {
    try {
      setLoading(true);
      setError("");

      const [historyResponse, devicesResponse] = await Promise.all([
        axiosInstance.get("/user/security/login-history"),
        axiosInstance.get("/user/security/devices"),
      ]);

      setHistory(historyResponse.data.history || []);
      setAttempts(historyResponse.data.attempts || []);
      setDevices(devicesResponse.data.devices || []);
      setCurrentDeviceId(devicesResponse.data.currentDeviceId || "");
    } catch (err: any) {
      console.error("Security data error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load account security information.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      loadSecurityData();
    }
  }, [user?._id]);

  const revokeDevice = async (deviceId: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this device?",
    );

    if (!confirmed) return;

    try {
      const response = await axiosInstance.delete(
        `/user/security/devices/${deviceId}`,
      );

      if (response.data.currentDeviceRevoked) {
        await logout();
        return;
      }

      await loadSecurityData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Unable to revoke device.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-8 text-foreground">
        Loading account security...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 text-foreground">
      <div className="mx-auto max-w-5xl space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Account Security</h1>
          <p className="mt-2 text-muted-foreground">
            Review your login activity and manage trusted devices.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500 p-4 text-red-500">
            {error}
          </div>
        )}

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Trusted Devices</h2>

          {devices.length === 0 ? (
            <p className="text-muted-foreground">No trusted devices found.</p>
          ) : (
            devices.map((device) => (
              <div
                key={device._id}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div className="space-y-1">
                    <h3 className="font-semibold">
                      {device.deviceName || "Unknown device"}
                    </h3>

                    <p className="text-sm text-muted-foreground">
                      {device.deviceType} · {device.browser} ·{" "}
                      {device.operatingSystem}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      {[device.city, device.state, device.country]
                        .filter(Boolean)
                        .join(", ") || "Location unavailable"}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      IP: {device.ipAddress || "Unavailable"}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Last used: {new Date(device.lastUsedAt).toLocaleString()}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Trust expires:{" "}
                      {new Date(device.expiresAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2">
                    {device._id === currentDeviceId && (
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                        Current device
                      </span>
                    )}

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => revokeDevice(device._id)}
                    >
                      Revoke access
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Login History</h2>

          {history.length === 0 ? (
            <p className="text-muted-foreground">No login history available.</p>
          ) : (
            history.map((entry) => (
              <div
                key={entry._id}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row">
                  <div>
                    <h3 className="font-semibold">
                      {entry.browser} {entry.browserVersion}
                    </h3>

                    <p className="text-sm text-muted-foreground">
                      {entry.operatingSystem} · {entry.deviceType}
                      {entry.deviceModel ? ` · ${entry.deviceModel}` : ""}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      {[entry.city, entry.state, entry.country]
                        .filter(Boolean)
                        .join(", ") || "Location unavailable"}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      IP: {entry.ipAddress || "Unavailable"}
                    </p>

                    {entry.approximateLocation && (
                      <p className="text-xs text-muted-foreground">
                        Approximate coordinates: {entry.approximateLocation}
                      </p>
                    )}
                  </div>

                  <div className="text-sm text-muted-foreground">
                    {new Date(entry.loginTime).toLocaleString()}
                  </div>
                </div>

                <p className="mt-3 text-sm font-medium text-green-600">
                  {entry.status}
                </p>
              </div>
            ))
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Login Attempts</h2>

          {attempts.length === 0 ? (
            <p className="text-muted-foreground">
              No additional login attempts recorded.
            </p>
          ) : (
            attempts.map((attempt) => (
              <div
                key={attempt._id}
                className="rounded-xl border border-border bg-card p-4"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row">
                  <div>
                    <p className="font-medium">{attempt.attemptType}</p>
                    <p className="text-sm text-muted-foreground">
                      {attempt.reason || "No additional details"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      IP: {attempt.ipAddress || "Unavailable"}
                    </p>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {new Date(attempt.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
};

export default SecurityPage;
