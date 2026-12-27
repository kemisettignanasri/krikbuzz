const express = require("express");
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const { protect } = require("../middleware/authMiddleware");

const { calculateScore } = require("../services/scoringService");

const {
    answerMatchQuestion
} = require("../services/aiService");

const router = express.Router();


// =====================================================
// AI MATCH QUESTION AND ANSWER
// POST /api/matches/:id/ask
// =====================================================

router.post("/:id/ask", protect, async (req, res) => {
    try {
        const { id } = req.params;
        const { question, innings = 1 } = req.body;

        // Validate match ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        // Validate question
        if (
            typeof question !== "string" ||
            !question.trim() ||
            question.trim().length > 500
        ) {
            return res.status(400).json({
                message: "Question must contain 1 to 500 characters"
            });
        }

        if (![1, 2].includes(Number(innings))) {
            return res.status(400).json({
                message: "Invalid innings"
            });
        }

        // Find match
        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        // Get current scoreboard
        const score = await calculateScore(
            id,
            Number(innings)
        );

        score.innings = Number(innings);

        // Get recent deliveries
        const balls = await Ball.find({
            matchId: id,
            innings: Number(innings)
        })
            .sort({ seq: 1 })
            .lean();

        // Generate AI answer
        const answer = await answerMatchQuestion(
            question.trim(),
            match,
            score,
            balls
        );

        return res.status(200).json({
            question: question.trim(),
            answer,
            matchId: id,
            innings: Number(innings)
        });

    } catch (error) {
        console.error("AI Q&A error:", error.message);

        return res.status(500).json({
            message: "Unable to answer match question"
        });
    }
});


module.exports = router;
