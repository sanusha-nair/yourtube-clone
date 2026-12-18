
import "dotenv/config";
import { RoomServiceClient } from "livekit-server-sdk";

const url = process.env.LIVEKIT_URL?.trim();
const key = process.env.LIVEKIT_API_KEY?.trim();
const secret = process.env.LIVEKIT_API_SECRET?.trim();

if (!url || !key || !secret) {
  console.log("Missing LiveKit environment variables.");
  process.exit(1);
}

const livekit = new RoomServiceClient(
  url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"),
  key,
  secret
);

try {
  const rooms = await livekit.listRooms([]);
  console.log("SUCCESS: LiveKit authentication works.");
  console.log("Rooms found:", rooms.length);
} catch (error) {
  console.log("FAILED: LiveKit authentication did not work.");
  console.log("Status:", error.status);
  console.log("Message:", error.message);
}
