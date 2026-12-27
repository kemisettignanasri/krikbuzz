
require("dotenv").config();

const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const simulatorRoutes = require("./routes/simulatorRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const aiRoutes = require("./routes/aiRoutes");

const {
    initializeWebSocket
} = require("./websocket/websocketServer");

const app = express();

// ======================================================
// CORS CONFIGURATION
// ======================================================

const allowedOrigins = [
    "http://localhost:5173",
    "https://krikbuzz-green.vercel.app",
    process.env.FRONTEND_URL?.trim().replace(/\/+$/, "")
].filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            console.error("Blocked CORS origin:", origin);

            return callback(null, false);
        },
        methods: [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ],
        allowedHeaders: [
            "Content-Type",
            "Authorization"
        ],
        credentials: true
    })
);

// ======================================================
// MIDDLEWARE
// ======================================================

app.use(express.json());

// ======================================================
// DEMO MATCH ID MAPPING
// ======================================================

app.use((req, res, next) => {
    const demoMatchId = process.env.DEMO_MATCH_ID;

    if (!demoMatchId) {
        return next();
    }

    if (!mongoose.Types.ObjectId.isValid(demoMatchId)) {
        console.error(
            "Invalid DEMO_MATCH_ID in environment variables"
        );

        return res.status(500).json({
            message: "Demo match configuration is invalid"
        });
    }

    req.url = req.url.replace(
        /^\/api\/matches\/demo(?=\/|$)/,
        `/api/matches/${demoMatchId}`
    );

    next();
});

// ======================================================
// API ROUTES
// ======================================================

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", aiRoutes);
app.use("/api/matches", simulatorRoutes);

// ======================================================
// HEALTH CHECK
// ======================================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Krikbuzz Live backend is running!",
        database:
            mongoose.connection.readyState === 1
                ? "connected"
                : "disconnected"
    });
});

// ======================================================
// SERVER STARTUP
// ======================================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error(
                "MONGODB_URI is missing from environment variables"
            );
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "krikbuzzLive"
        });

        console.log("MongoDB connected successfully!");

        console.log("Allowed CORS origins:", allowedOrigins);

        const server = http.createServer(app);

        initializeWebSocket(server);

        server.listen(PORT, () => {
            console.log(
                `Krikbuzz Live server running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }
};

startServer();
