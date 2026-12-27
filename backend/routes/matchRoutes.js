
const express = require("express");
const mongoose = require("mongoose");

const {
    broadcastBall,
    broadcastCommentary
} = require("../websocket/websocketServer");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const { generateBallCommentary } = require("../services/aiService");
const { settleOverPredictions } = require("../services/predictionService");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const {
    calculateScore,
    calculateBowlingStats,
    calculateBattingStats
} = require("../services/scoringService");

const router = express.Router();


// =====================================================
// 1. GET ALL MATCHES
// GET /api/matches
// =====================================================

router.get("/", async (req, res) => {
    try {
        const matches = await Match.find().sort({ createdAt: -1 });

        return res.status(200).json(matches);

    } catch (error) {
        console.error("Get matches error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch matches"
        });
    }
});


// =====================================================
// 2. GET MATCH BY ID
// GET /api/matches/:id
// =====================================================

router.get("/:id", async (req, res) => {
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

        return res.status(200).json(match);

    } catch (error) {
        console.error("Get match error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch match"
        });
    }
});


// =====================================================
// 3. CREATE MATCH (ADMIN ONLY)
// POST /api/matches
// =====================================================

router.post("/", protect, adminOnly, async (req, res) => {
    try {
        const {
            team1,
            team2,
            oversLimit = 20
        } = req.body;

        if (
            !team1?.name ||
            !team1?.shortName ||
            !team2?.name ||
            !team2?.shortName
        ) {
            return res.status(400).json({
                message: "Both teams must have a name and short name"
            });
        }

        if (
            !Number.isInteger(oversLimit) ||
            oversLimit < 1 ||
            oversLimit > 50
        ) {
            return res.status(400).json({
                message: "Overs limit must be between 1 and 50"
            });
        }

        const match = await Match.create({
            team1,
            team2,
            oversLimit,
            status: "scheduled",
            createdBy: req.user.userId
        });

        return res.status(201).json({
            message: "Match created successfully",
            match
        });

    } catch (error) {
        console.error("Create match error:", error.message);

        return res.status(500).json({
            message: "Unable to create match"
        });
    }
});


// =====================================================
// 4. UPDATE MATCH STATUS (ADMIN ONLY)
// PATCH /api/matches/:id/status
// =====================================================

router.patch("/:id/status", protect, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        const validStatuses = ["scheduled", "live", "completed"];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid match status"
            });
        }

        const match = await Match.findByIdAndUpdate(
            id,
            { status },
            { new: true, runValidators: true }
        );

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        return res.status(200).json({
            message: "Match status updated successfully",
            match
        });

    } catch (error) {
        console.error("Update status error:", error.message);

        return res.status(500).json({
            message: "Unable to update match status"
        });
    }
});


// =====================================================
// 5. GET CURRENT SCOREBOARD
// GET /api/matches/:id/score
// =====================================================

router.get("/:id/score", async (req, res) => {
    try {
        const { id } = req.params;
        const innings = Number(req.query.innings || 1);

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (![1, 2].includes(innings)) {
            return res.status(400).json({
                message: "Innings must be 1 or 2"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const score = await calculateScore(id, innings);

        return res.status(200).json({
            matchId: id,
            innings,
            team1: match.team1,
            team2: match.team2,
            status: match.status,
            score
        });

    } catch (error) {
        console.error("Scoreboard error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch scoreboard"
        });
    }
});


// =====================================================
// 6. GET BATTING STATISTICS
// GET /api/matches/:id/batting-stats?innings=1
// =====================================================

router.get("/:id/batting-stats", async (req, res) => {
    try {
        const { id } = req.params;
        const innings = Number(req.query.innings || 1);

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (![1, 2].includes(innings)) {
            return res.status(400).json({
                message: "Innings must be 1 or 2"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const battingStats = await calculateBattingStats(
            id,
            innings
        );

        return res.status(200).json({
            matchId: id,
            innings,
            battingStats
        });

    } catch (error) {
        console.error("Batting statistics error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch batting statistics"
        });
    }
});


// =====================================================
// 7. GET BOWLING STATISTICS
// GET /api/matches/:id/bowling-stats?innings=1
// =====================================================

router.get("/:id/bowling-stats", async (req, res) => {
    try {
        const { id } = req.params;
        const innings = Number(req.query.innings || 1);

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (![1, 2].includes(innings)) {
            return res.status(400).json({
                message: "Innings must be 1 or 2"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const bowlingStats = await calculateBowlingStats(
            id,
            innings
        );

        return res.status(200).json({
            matchId: id,
            innings,
            bowlingStats
        });

    } catch (error) {
        console.error("Bowling statistics error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch bowling statistics"
        });
    }
});


// =====================================================
// 8. ADD BALL-BY-BALL DELIVERY (ADMIN ONLY)
// POST /api/matches/:id/balls
// =====================================================

router.post("/:id/balls", protect, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;

        const {
            innings = 1,
            batsmanRuns = 0,
            extras = 0,
            extrasType = null,
            wickets = 0,
            wicketType = null,
            commentary = "",
            strikerName,
            nonStrikerName,
            bowlerName,
            dismissedBatsman = null
        } = req.body;

        // Validate match ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        // Validate innings
        if (![1, 2].includes(Number(innings))) {
            return res.status(400).json({
                message: "Innings must be 1 or 2"
            });
        }

        // Validate runs and wickets
        if (
            !Number.isInteger(batsmanRuns) ||
            batsmanRuns < 0 ||
            !Number.isInteger(extras) ||
            extras < 0 ||
            !Number.isInteger(wickets) ||
            ![0, 1].includes(wickets)
        ) {
            return res.status(400).json({
                message: "Invalid runs or wickets"
            });
        }

        // Validate extras
        const validExtras = ["wide", "no-ball", "bye", "leg-bye"];

        if (
            extrasType !== null &&
            !validExtras.includes(extrasType)
        ) {
            return res.status(400).json({
                message: "Invalid extras type"
            });
        }

        if (extras > 0 && extrasType === null) {
            return res.status(400).json({
                message: "Extras type is required when extras are scored"
            });
        }

        if (extras === 0 && extrasType !== null) {
            return res.status(400).json({
                message: "Extras type cannot be provided when extras are zero"
            });
        }

        // Wide and no-ball must include at least one extra
        if (
            ["wide", "no-ball"].includes(extrasType) &&
            extras < 1
        ) {
            return res.status(400).json({
                message: "Wide and no-ball deliveries must include at least one extra run"
            });
        }

        // Validate wicket type
        const validWickets = [
            "bowled",
            "caught",
            "lbw",
            "run-out",
            "stumped",
            "hit-wicket",
            "retired-out"
        ];

        if (wickets === 1 && !validWickets.includes(wicketType)) {
            return res.status(400).json({
                message: "A valid wicket type is required"
            });
        }

        if (wickets === 0 && wicketType !== null) {
            return res.status(400).json({
                message: "Wicket type cannot be provided when no wicket falls"
            });
        }

        // Validate batter information
        if (
            typeof strikerName !== "string" ||
            !strikerName.trim() ||
            typeof nonStrikerName !== "string" ||
            !nonStrikerName.trim()
        ) {
            return res.status(400).json({
                message: "Striker and non-striker names are required"
            });
        }

        if (
            strikerName.trim().toLowerCase() ===
            nonStrikerName.trim().toLowerCase()
        ) {
            return res.status(400).json({
                message: "Striker and non-striker must be different players"
            });
        }

        // Validate bowler information
        if (
            typeof bowlerName !== "string" ||
            !bowlerName.trim()
        ) {
            return res.status(400).json({
                message: "Valid bowler name is required"
            });
        }

        // Validate dismissed batsman
        if (
            wickets === 1 &&
            (
                typeof dismissedBatsman !== "string" ||
                !dismissedBatsman.trim() ||
                ![
                    strikerName.trim().toLowerCase(),
                    nonStrikerName.trim().toLowerCase()
                ].includes(dismissedBatsman.trim().toLowerCase())
            )
        ) {
            return res.status(400).json({
                message: "Dismissed batsman must be the striker or non-striker"
            });
        }

        if (wickets === 0 && dismissedBatsman !== null) {
            return res.status(400).json({
                message: "Dismissed batsman cannot be provided without a wicket"
            });
        }

        // Validate commentary
        if (
            typeof commentary !== "string" ||
            commentary.length > 500
        ) {
            return res.status(400).json({
                message: "Commentary must be a string of at most 500 characters"
            });
        }

        // Find match
        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                message: "Match must be live to add deliveries"
            });
        }

        if (Number(innings) > match.currentInnings) {
            return res.status(400).json({
                message: "This innings has not started yet"
            });
        }

        // Find latest sequence number for this match
        const lastBall = await Ball.findOne({
            matchId: id
        }).sort({ seq: -1 }).lean();

        const seq = lastBall ? lastBall.seq + 1 : 1;

        // Count legal deliveries in this innings
        const legalBallsBefore = await Ball.countDocuments({
            matchId: id,
            innings: Number(innings),
            isLegal: true
        });

        if (legalBallsBefore >= match.oversLimit * 6) {
            return res.status(400).json({
                message: "The overs limit for this innings has been reached"
            });
        }

        // Calculate over and ball number
        const overNumber = Math.floor(legalBallsBefore / 6) + 1;
        const ballNumber = (legalBallsBefore % 6) + 1;

        // Wides and no-balls are illegal deliveries
        const isLegal = !["wide", "no-ball"].includes(extrasType);

        const totalDeliveryRuns = batsmanRuns + extras;

        // Save delivery
        const ball = await Ball.create({
            matchId: id,
            innings: Number(innings),
            seq,
            overNumber,
            ballNumber,
            runs: totalDeliveryRuns,
            batsmanRuns,
            extras,
            extrasType,
            wickets,
            wicketType,
            strikerName: strikerName.trim(),
            nonStrikerName: nonStrikerName.trim(),
            bowlerName: bowlerName.trim(),
            dismissedBatsman:
                wickets === 1 ? dismissedBatsman.trim() : null,
            isLegal,
            commentary: commentary.trim()
        });

        // Broadcast the saved delivery immediately.
broadcastBall(id, ball.toObject());

// Generate AI commentary in the background.
generateBallCommentary(ball, match)
    .then(async (aiCommentary) => {
        ball.commentary = aiCommentary;
        await ball.save();

        // Send the updated commentary to connected clients.
        broadcastCommentary(id, ball.seq, aiCommentary);

        console.log(`AI commentary generated for ball ${ball.seq}`);
    })
    .catch((error) => {
        console.error(
            `AI commentary update failed for ball ${ball.seq}:`,
            error.message
        );
    });

        // Settle predictions after the sixth legal ball
        if (isLegal && ballNumber === 6) {
            const result = await settleOverPredictions(
                id,
                Number(innings),
                overNumber
            );

            console.log("Prediction results:", result);
        }

        // Calculate updated scoreboard
        const score = await calculateScore(id, Number(innings));

        return res.status(201).json({
            message: "Ball recorded successfully",
            ball,
            score
        });

    } catch (error) {
        console.error("Ball scoring error:", error.message);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Duplicate delivery sequence. Please retry."
            });
        }

        return res.status(500).json({
            message: "Unable to record ball"
        });
    }
});


// =====================================================
// 9. GET BALL-BY-BALL FEED
// GET /api/matches/:id/balls?since=0
// =====================================================

router.get("/:id/balls", async (req, res) => {
    try {
        const { id } = req.params;
        const since = Number(req.query.since || 0);

        const innings = req.query.innings
            ? Number(req.query.innings)
            : null;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid match ID"
            });
        }

        if (!Number.isInteger(since) || since < 0) {
            return res.status(400).json({
                message: "Invalid sequence number"
            });
        }

        if (
            innings !== null &&
            ![1, 2].includes(innings)
        ) {
            return res.status(400).json({
                message: "Innings must be 1 or 2"
            });
        }

        const match = await Match.findById(id);

        if (!match) {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const filter = {
            matchId: id,
            seq: { $gt: since }
        };

        if (innings !== null) {
            filter.innings = innings;
        }

        const balls = await Ball.find(filter)
            .sort({ seq: 1 })
            .lean();

        return res.status(200).json({
            matchId: id,
            since,
            count: balls.length,
            balls
        });

    } catch (error) {
        console.error("Ball feed error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch ball feed"
        });
    }
});


module.exports = router;
