
const WebSocket = require("ws");
const mongoose = require("mongoose");
const Ball = require("../models/Ball");

const matchClients = new Map();

const resolveMatchId = (value) => {
    if (value === "demo") {
        value = process.env.DEMO_MATCH_ID;
    }

    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return null;
    }

    return new mongoose.Types.ObjectId(value).toString();
};

const sendBall = (ws, matchId, ball) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    ws.send(JSON.stringify({
        type: "ball",
        matchId,
        seq: ball.seq,
        ball
    }));
};

// NEW: Send AI commentary updates to connected clients.
const sendCommentary = (ws, matchId, seq, commentary) => {
    if (ws.readyState !== WebSocket.OPEN) return;

    ws.send(JSON.stringify({
        type: "commentary",
        matchId,
        seq,
        commentary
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

            const requestedMatchId = url.searchParams.get("matchId");
            const matchId = resolveMatchId(requestedMatchId);

            const since = Number(url.searchParams.get("since") || 0);

            if (
                !matchId ||
                !Number.isSafeInteger(since) ||
                since < 0
            ) {
                ws.close(1008, "Invalid match ID or sequence");
                return;
            }

            ws.matchId = matchId;
            ws.isAlive = true;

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
                console.error("WebSocket client error:", error.message);
            });

            // Replay missed balls in sequence order.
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
            console.error("WebSocket connection error:", error.message);

            if (ws.readyState === WebSocket.OPEN) {
                ws.close(1011, "Internal server error");
            }
        }
    });

    // Heartbeat.
    const heartbeat = setInterval(() => {
        wss.clients.forEach((ws) => {
            if (ws.isAlive === false) {
                return ws.terminate();
            }

            ws.isAlive = false;
            ws.ping();
        });
    }, 30000);

    wss.on("close", () => {
        clearInterval(heartbeat);
    });

    return wss;
};

// Broadcast a new ball.
const broadcastBall = (matchId, ball) => {
    const id = matchId.toString();
    const clients = matchClients.get(id);

    if (!clients) return;

    clients.forEach((ws) => {
        sendBall(ws, id, ball);
    });
};

// NEW: Broadcast generated AI commentary.
const broadcastCommentary = (matchId, seq, commentary) => {
    const id = matchId.toString();
    const clients = matchClients.get(id);

    if (!clients) return;

    clients.forEach((ws) => {
        sendCommentary(ws, id, seq, commentary);
    });
};

// Broadcast chat messages.
const broadcastChat = (matchId, message) => {
    const id = matchId.toString();
    const clients = matchClients.get(id);

    if (!clients) return;

    clients.forEach((ws) => {
        if (ws.readyState !== WebSocket.OPEN) return;

        ws.send(JSON.stringify({
            type: "NEW_CHAT",
            matchId: id,
            message
        }));
    });
};

module.exports = {
    initializeWebSocket,
    broadcastBall,
    broadcastCommentary,
    broadcastChat
};
