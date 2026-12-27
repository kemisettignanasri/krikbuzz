
const express = require("express");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");

const Chat = require("../models/Chat");
const Match = require("../models/Match");
const User = require("../models/User");

const { protect } = require("../middleware/authMiddleware");
const { broadcastChat } = require("../websocket/websocketServer");

const router = express.Router();


// =====================================================
// CHAT RATE LIMITER
// Maximum 5 messages every 10 seconds
// =====================================================

const chatLimiter = rateLimit({
    windowMs: 10 * 1000,
    max: 5,
    message: {
        message: "Too many messages. Please wait before sending again."
    },
    standardHeaders: true,
    legacyHeaders: false
});


// =====================================================
// BASIC CONTENT MODERATION
// =====================================================

const blockedWords = [
    "abuseword1",
    "abuseword2"
];


// =====================================================
// 1. SEND CHAT MESSAGE
// POST /api/matches/:id/chat
// =====================================================

router.post("/:id/chat", protect, chatLimiter, async (req, res) => {
    try {
        const { id } = req.params;
        const { text } = req.body;

        // Validate match ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        // Validate message
        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 500
        ) {
            return res.status(400).json({
                message: "Message must contain 1 to 500 characters"
            });
        }

        // Check match existence
        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        // Basic content moderation
        const normalizedText = text.trim().toLowerCase();

        const isBlocked = blockedWords.some(word =>
            normalizedText.includes(word)
        );

        // Find the logged-in user
        const user = await User.findById(req.user.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Save chat message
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

        // Broadcast only messages that pass moderation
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


// =====================================================
// 2. GET CHAT MESSAGES
// GET /api/matches/:id/chat
// =====================================================

router.get("/:id/chat", async (req, res) => {
    try {
        const { id } = req.params;

        // Validate match ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        // Check match existence
        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        // Retrieve latest 100 messages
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
