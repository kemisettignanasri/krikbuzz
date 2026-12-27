const express = require("express");
const mongoose = require("mongoose");

const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

const {
    getLeaderboard
} = require("../services/predictionService");


// =====================================================
// 1. SUBMIT PREDICTION
// POST /api/matches/:id/predictions
// =====================================================

router.post("/:id/predictions", protect, async (req, res) => {
    try {
        const { id } = req.params;
        const { innings = 1, bucket } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (![1, 2].includes(Number(innings))) {
            return res.status(400).json({
                message: "Invalid innings"
            });
        }

        const validBuckets = ["0-5", "6-10", "11+"];

        if (!validBuckets.includes(bucket)) {
            return res.status(400).json({
                message: "Invalid prediction bucket"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                message: "Predictions are available only during live matches"
            });
        }

        // Count legal deliveries in this innings
        const legalBalls = await Ball.countDocuments({
            matchId: id,
            innings: Number(innings),
            isLegal: true
        });

        const currentOver = Math.floor(legalBalls / 6) + 1;

        // Lock predictions once the over begins
        if (legalBalls % 6 !== 0) {
            return res.status(400).json({
                message: "Prediction is locked because the over has started"
            });
        }

        if (currentOver > match.oversLimit) {
            return res.status(400).json({
                message: "No more overs available"
            });
        }

        const prediction = await Prediction.create({
            matchId: id,
            userId: req.user.userId,
            innings: Number(innings),
            overNumber: currentOver,
            bucket,
            points: 0
        });

        return res.status(201).json({
            message: "Prediction submitted successfully",
            prediction
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You have already predicted for this over"
            });
        }

        console.error("Prediction error:", error.message);

        return res.status(500).json({
            message: "Unable to submit prediction"
        });
    }
});


// =====================================================
// 2. GET USER PREDICTIONS
// GET /api/matches/:id/predictions
// =====================================================

router.get("/:id/predictions", protect, async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        const predictions = await Prediction.find({
            matchId: id,
            userId: req.user.userId
        }).sort({
            innings: 1,
            overNumber: 1
        });

        return res.status(200).json({
            count: predictions.length,
            predictions
        });

    } catch (error) {
        console.error("Get predictions error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch predictions"
        });
    }
});


// =====================================================
// 3. GET MATCH LEADERBOARD
// GET /api/matches/:id/leaderboard
// =====================================================

router.get("/:id/leaderboard", async (req, res) => {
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

        const leaderboard = await getLeaderboard(
            new mongoose.Types.ObjectId(id)
        );

        return res.status(200).json({
            matchId: id,
            totalParticipants: leaderboard.length,
            leaderboard
        });

    } catch (error) {
        console.error("Leaderboard error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch leaderboard"
        });
    }
});

module.exports = router;
