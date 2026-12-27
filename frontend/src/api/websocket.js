
const MATCH_ID = "demo";

const WS_BASE_URL =
    import.meta.env.VITE_WS_URL || "ws://localhost:5000/ws";

// Connect to the live match WebSocket.
// Automatically reconnect if the connection is interrupted.
export const connectMatchWebSocket = (onMessage, since = 0) => {
    let currentSocket = null;
    let lastSeq = Number(since) || 0;
    let reconnectTimer = null;
    let reconnectAttempts = 0;
    let manuallyClosed = false;

    const connect = () => {
        if (manuallyClosed) return;

        const separator = WS_BASE_URL.includes("?") ? "&" : "?";

        const url =
            `${WS_BASE_URL}${separator}` +
            `matchId=${encodeURIComponent(MATCH_ID)}` +
            `&since=${lastSeq}`;

        const socket = new WebSocket(url);

        currentSocket = socket;

        socket.onopen = () => {
            console.log("Connected to Krikbuzz Live WebSocket");
            reconnectAttempts = 0;
        };

        socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                // Keep track of the latest received ball.
                if (
                    data.type === "ball" &&
                    Number.isSafeInteger(Number(data.seq))
                ) {
                    lastSeq = Math.max(
                        lastSeq,
                        Number(data.seq)
                    );
                }

                // Pass ball and chat events to the application.
                if (typeof onMessage === "function") {
                    onMessage(event);
                }

            } catch (error) {
                console.error(
                    "Invalid WebSocket message:",
                    error
                );
            }
        };

        socket.onerror = (error) => {
            console.error("WebSocket connection error:", error);
        };

        socket.onclose = () => {
            console.log("WebSocket disconnected");

            if (manuallyClosed) return;

            // Exponential reconnect delay, capped at 10 seconds.
            reconnectAttempts += 1;

            const delay = Math.min(
                1000 * Math.pow(2, reconnectAttempts - 1),
                10000
            );

            reconnectTimer = setTimeout(() => {
                connect();
            }, delay);
        };
    };

    connect();

    // Return a controller so App.jsx can close the connection.
    return {
        close: () => {
            manuallyClosed = true;

            if (reconnectTimer) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }

            if (currentSocket) {
                currentSocket.close();
            }
        },

        getLastSeq: () => lastSeq
    };
};
