
const WebSocket = require("ws");
const mongoose = require("mongoose");
const Ball = require("../models/Ball");

const matchClients = new Map();

// Convert the public demo ID into the actual MongoDB ObjectId.
const resolveMatchId = (value) => {
    if (value === "demo") {
        value = process.env.DEMO_MATCH_ID;
    }

    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return null;
    }

    return new mongoose.Types.ObjectId(value).toString();
};

// Send an individual ball event.
const sendBall = (ws, matchId, ball) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    ws.send(JSON.stringify({
        type: "ball",
        matchId,
        seq: ball.seq,
        ball
    }));
};

const initializeWebSocket = (server) => {
    const wss = new WebSocket.Server({
        server,
        path: "/ws"
    });

    wss.on("connection", async (ws, req) => {
        try {
            const url = new URL(req.url, "http://localhost");

            const requestedMatchId =
                url.searchParams.get("matchId");

            const matchId = resolveMatchId(requestedMatchId);

            const since = Number(
                url.searchParams.get("since") || 0
            );

            if (
                !matchId ||
                !Number.isSafeInteger(since) ||
                since < 0
            ) {
                ws.close(1008, "Invalid connection parameters");
                return;
            }

            ws.matchId = matchId;
            ws.isAlive = true;

            // Register client.
            if (!matchClients.has(matchId)) {
                matchClients.set(matchId, new Set());
            }

            matchClients.get(matchId).add(ws);

            ws.on("pong", () => {
                ws.isAlive = true;
            });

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
                console.error(
                    "WebSocket client error:",
                    error.message
                );
            });

            // Replay all missed balls in sequence order.
            const missedBalls = await Ball.find({
                matchId,
                seq: { $gt: since }
            })
                .sort({ seq: 1 })
                .lean();

            if (ws.readyState === WebSocket.OPEN) {
                for (const ball of missedBalls) {
                    sendBall(ws, matchId, ball);
                }
            }

        } catch (error) {
            console.error(
                "WebSocket connection error:",
                error.message
            );

            if (ws.readyState === WebSocket.OPEN) {
                ws.close(1011, "Server error");
            }
        }
    });

    // Heartbeat to detect disconnected clients.
    const heartbeat = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (!ws.isAlive) {
                ws.terminate();
                return;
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

// Broadcast a new ball to connected clients.
const broadcastBall = (matchId, ball) => {
    const id = matchId.toString();
    const clients = matchClients.get(id);

    if (!clients) return;

    clients.forEach((ws) => {
        sendBall(ws, id, ball);
    });
};

// Broadcast a new chat message.
const broadcastChat = (matchId, message) => {
    const id = matchId.toString();
    const clients = matchClients.get(id);

    if (!clients) return;

    const data = JSON.stringify({
        type: "NEW_CHAT",
        matchId: id,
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
