require("dotenv").config();

const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// Import routes after loading environment variables
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const aiRoutes = require("./routes/aiRoutes");

// Import WebSocket server
const {
    initializeWebSocket
} = require("./websocket/websocketServer");

const app = express();

// Middleware
app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// Match routes
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", aiRoutes);

// Health check API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        message: "Krikbuzz Live backend is running!",
        database: mongoose.connection.readyState === 1
            ? "connected"
            : "disconnected"
    });
});

// Start server after database connection
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
            throw new Error("Required environment variables are missing");
        }

        if (!process.env.GEMINI_API_KEY) {
            throw new Error("GEMINI_API_KEY is missing from .env file");
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "krikbuzzLive"
        });

        console.log("MongoDB connected successfully!");

        const server = http.createServer(app);

        initializeWebSocket(server);

        server.listen(PORT, () => {
            console.log(`Krikbuzz Live server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
