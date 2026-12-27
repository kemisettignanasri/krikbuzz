
const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const Chat = require("../models/Chat");
const Match = require("../models/Match");
const User = require("../models/User");

const { protect } = require("../middleware/authMiddleware");
const { broadcastChat } = require("../websocket/websocketServer");

const router = express.Router();

// Maximum 5 messages per authenticated user every 10 seconds
const chatLimiter = rateLimit({
    windowMs: 10 * 1000,
    limit: 5,

    // Track each authenticated fan separately
    keyGenerator: (req) => {
        return String(req.user.userId);
    },

    standardHeaders: true,
    legacyHeaders: false,

    message: {
        message: "Too many messages. Please wait 10 seconds before sending again."
    },

    handler: (req, res) => {
        return res.status(429).json({
            message: "Too many messages. Please wait 10 seconds before sending again."
        });
    }
});

// Basic content moderation placeholder
const blockedWords = [
    "abuseword1",
    "abuseword2"
];

// POST /api/matches/:id/chat
router.post("/:id/chat", protect, chatLimiter, async (req, res) => {
    try {
        const { id } = req.params;
        const { text } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 500
        ) {
            return res.status(400).json({
                message: "Message must contain 1 to 500 characters"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const normalizedText = text.trim().toLowerCase();

        const isBlocked = blockedWords.some(word =>
            normalizedText.includes(word)
        );

        const user = await User.findById(req.user.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const message = await Chat.create({
            matchId: id,
            userId: req.user.userId,
            username: user.name,
            text: text.trim(),
            isModerated: isBlocked,
            isBlocked,
            moderationReason: isBlocked
                ? "Inappropriate language"
                : ""
        });

        if (!isBlocked) {
            broadcastChat(id, message.toObject());
        }

        if (isBlocked) {
            return res.status(422).json({
                message: "Message blocked by moderation",
                moderationReason: message.moderationReason
            });
        }

        return res.status(201).json({
            message: "Message sent successfully",
            chat: message
        });

    } catch (error) {
        console.error("Chat error:", error.message);

        return res.status(500).json({
            message: "Unable to send chat message"
        });
    }
});

// GET /api/matches/:id/chat
router.get("/:id/chat", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const messages = await Chat.find({
            matchId: id,
            isBlocked: false
        })
            .sort({ createdAt: 1 })
            .limit(100);

        return res.status(200).json({
            count: messages.length,
            messages
        });

    } catch (error) {
        console.error("Get chat error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch chat messages"
        });
    }
});

module.exports = router;
