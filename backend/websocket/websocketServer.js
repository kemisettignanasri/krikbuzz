const WebSocket = require("ws");
const Ball = require("../models/Ball");

// Store connected clients by match ID
const matchClients = new Map();

const initializeWebSocket = (server) => {

    const wss = new WebSocket.Server({
        server,
        path: "/ws"
    });

    wss.on("connection", async (ws, req) => {
        try {
            const url = new URL(
                req.url,
                `http://${req.headers.host}`
            );

            const matchId = url.searchParams.get("matchId");
            const since = Number(
                url.searchParams.get("since") || 0
            );

            // Validate match ID
            if (
                !matchId ||
                !/^[0-9a-fA-F]{24}$/.test(matchId) ||
                !Number.isInteger(since) ||
                since < 0
            ) {
                ws.close(1008, "Invalid connection parameters");
                return;
            }

            // Register client for this match
            if (!matchClients.has(matchId)) {
                matchClients.set(matchId, new Set());
            }

            matchClients.get(matchId).add(ws);

            ws.matchId = matchId;
            ws.isAlive = true;

            // Handle heartbeat
            ws.on("pong", () => {
                ws.isAlive = true;
            });

            // Send missed deliveries after reconnection
            const missedBalls = await Ball.find({
                matchId,
                seq: { $gt: since }
            })
                .sort({ seq: 1 })
                .lean();

            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                    type: "REPLAY",
                    matchId,
                    balls: missedBalls
                }));
            }

            ws.on("close", () => {
                const clients = matchClients.get(matchId);

                if (clients) {
                    clients.delete(ws);

                    if (clients.size === 0) {
                        matchClients.delete(matchId);
                    }
                }
            });

            ws.on("error", (error) => {
                console.error("WebSocket client error:", error.message);
            });

        } catch (error) {
            console.error("WebSocket connection error:", error.message);
            ws.close(1011, "Server error");
        }
    });

    // Heartbeat to remove disconnected clients
    const heartbeat = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) {
                return ws.terminate();
            }

            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);

    wss.on("close", () => {
        clearInterval(heartbeat);
    });

    console.log("WebSocket server initialized at /ws");

    return wss;
};


// Broadcast a new delivery to connected clients
const broadcastBall = (matchId, ball) => {
    const clients = matchClients.get(matchId.toString());

    if (!clients) return;

    const message = JSON.stringify({
        type: "NEW_BALL",
        matchId: matchId.toString(),
        ball
    });

    clients.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(message);
        }
    });
};

// Broadcast a new chat message to connected users
const broadcastChat = (matchId, message) => {
    const clients = matchClients.get(matchId.toString());

    if (!clients) return;

    const data = JSON.stringify({
        type: "NEW_CHAT",
        matchId: matchId.toString(),
        message
    });

    clients.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(data);
        }
    });
};

module.exports = {
    initializeWebSocket,
    broadcastBall,
    broadcastChat
};