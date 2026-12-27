
const MATCH_ID = "6b2e020bb1ffad8580fc3230";

export const connectMatchWebSocket = (onMessage) => {
    const socket = new WebSocket(
        `ws://localhost:5000/ws?matchId=${MATCH_ID}&since=0`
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
