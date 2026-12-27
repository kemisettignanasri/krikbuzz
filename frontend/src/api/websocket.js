
const MATCH_ID = "6b2e020bb1ffad8580fc3230";

const WS_BASE_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:5000/ws";

export const connectMatchWebSocket = (onMessage, since = 0) => {
  const separator = WS_BASE_URL.includes("?") ? "&" : "?";

  const socket = new WebSocket(
    `${WS_BASE_URL}${separator}matchId=${MATCH_ID}&since=${since}`
  );

  socket.onopen = () => {
    console.log("Connected to live match WebSocket");
  };

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (error) {
      console.error("WebSocket message error:", error);
    }
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  socket.onclose = () => {
    console.log("WebSocket disconnected");
  };

  return socket;
};
