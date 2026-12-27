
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

const { initializeWebSocket } = require("./websocket/websocketServer");

const app = express();

// Allow local development and deployed Vercel frontend
const allowedOrigins = [
  "http://localhost:5173",
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (such as health checks)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    }
  })
);

app.use(express.json());

// Map the required public demo ID to its MongoDB ObjectId.
// This allows all existing match routes to support /matches/demo.
app.use((req, res, next) => {
    const demoMatchId = process.env.DEMO_MATCH_ID;

    if (!demoMatchId) {
        return next();
    }

    if (!mongoose.Types.ObjectId.isValid(demoMatchId)) {
        console.error("Invalid DEMO_MATCH_ID in environment variables");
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

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", aiRoutes);
app.use("/api/matches", simulatorRoutes);

// Health check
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

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from environment variables");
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
