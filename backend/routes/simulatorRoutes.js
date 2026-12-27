
const express = require("express");
const mongoose = require("mongoose");

const Match = require("../models/Match");
const Ball = require("../models/Ball");

const {
    broadcastBall,
    broadcastCommentary
} = require("../websocket/websocketServer");

const {
    generateBallCommentary
} = require("../services/aiService");
const {
    settleOverPredictions
} = require("../services/predictionService");

const {
    protect,
    adminOnly
} = require("../middleware/authMiddleware");

const router = express.Router();

const SIMULATOR_INTERVAL = 3000;

const simulators = new Map();

// Generate commentary without consuming Gemini API quota.
const createCommentary = (strikerName, runs) => {
    const comments = {
        0: `${strikerName} defends the delivery. No run.`,
        1: `${strikerName} takes a quick single.`,
        2: `${strikerName} places the ball into the gap and runs two.`,
        3: `${strikerName} runs three. Excellent running between the wickets.`,
        4: `${strikerName} finds the boundary for four!`,
        6: `${strikerName} launches the ball over the boundary for six!`
    };

    return comments[runs] ||
        `${strikerName} scores ${runs} runs.`;
};

// Generate one simulated delivery.

const generateSimulatedBall = async (matchId) => {
    const match = await Match.findById(matchId);

    if (
        !match ||
        match.status !== "live" ||
        !match.simulatorEnabled
    ) {
        return false;
    }

    const innings = match.currentInnings;

    const legalBallsBefore = await Ball.countDocuments({
        matchId,
        innings,
        isLegal: true
    });

    const overNumber = Math.floor(legalBallsBefore / 6) + 1;
    const ballNumber = (legalBallsBefore % 6) + 1;

    const lastBall = await Ball.findOne({ matchId })
        .sort({ seq: -1 })
        .lean();

    const seq = lastBall ? lastBall.seq + 1 : 1;

    const strikerName = lastBall?.strikerName || "Batter 1";
    const nonStrikerName =
        lastBall?.nonStrikerName || "Batter 2";
    const bowlerName = lastBall?.bowlerName || "Bowler 1";

    const possibleRuns = [0, 0, 1, 1, 2, 3, 4, 4, 6];

    const batsmanRuns =
        possibleRuns[
            Math.floor(Math.random() * possibleRuns.length)
        ];

    // Save the delivery with temporary commentary.
    const ball = await Ball.create({
        matchId,
        innings,
        seq,
        overNumber,
        ballNumber,
        runs: batsmanRuns,
        batsmanRuns,
        extras: 0,
        extrasType: null,
        wickets: 0,
        wicketType: null,
        strikerName,
        nonStrikerName,
        bowlerName,
        dismissedBatsman: null,
        isLegal: true,
        commentary: "Generating AI commentary..."
    });

    // Broadcast immediately without waiting for Gemini.
    broadcastBall(matchId, ball.toObject());

    // Generate AI commentary asynchronously.
    generateBallCommentary(ball, match)
        .then(async (aiCommentary) => {
            const updatedBall = await Ball.findById(ball._id);

            if (!updatedBall) return;

            updatedBall.commentary = aiCommentary;
            await updatedBall.save();

            broadcastCommentary(
                matchId,
                updatedBall.seq,
                aiCommentary
            );

            console.log(
                `Simulator AI commentary generated for ball ${updatedBall.seq}`
            );
        })
        .catch((error) => {
            console.error(
                `Simulator AI commentary error for ball ${seq}:`,
                error.message
            );
        });

    // Settle predictions at the end of each over.
    if (ballNumber === 6) {
        try {
            const result = await settleOverPredictions(
                matchId,
                innings,
                overNumber
            );

            console.log(
                "Simulator prediction results:",
                result
            );
        } catch (error) {
            console.error(
                "Prediction settlement error:",
                error.message
            );
        }
    }

    console.log(
        `Simulator: ${overNumber}.${ballNumber} - ${batsmanRuns} run(s)`
    );

    return true;
};


// Schedule one delivery at a time.
const scheduleNextDelivery = (matchId, state) => {
    if (
        state.stopped ||
        simulators.get(matchId) !== state
    ) {
        return;
    }

    state.timeout = setTimeout(async () => {
        if (
            state.stopped ||
            simulators.get(matchId) !== state
        ) {
            return;
        }

        state.inFlight = (async () => {
            try {
                const generated =
                    await generateSimulatedBall(matchId);

                if (!generated) {
                    state.stopped = true;

                    const match = await Match.findById(matchId);

                    if (match && match.simulatorEnabled) {
                        match.simulatorEnabled = false;
                        await match.save();
                    }
                }
            } catch (error) {
                console.error(
                    "Simulator delivery error:",
                    error.message
                );
            }
        })();

        await state.inFlight;
        state.inFlight = null;

        if (
            state.stopped ||
            simulators.get(matchId) !== state
        ) {
            return;
        }

        scheduleNextDelivery(matchId, state);

    }, SIMULATOR_INTERVAL);
};

// Start or stop simulator.
router.post(
    "/:id/simulate",
    protect,
    adminOnly,
    async (req, res) => {
        try {
            const { id } = req.params;
            const { action } = req.body;

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    message: "Invalid match ID"
                });
            }

            if (!["start", "stop"].includes(action)) {
                return res.status(400).json({
                    message: 'Action must be "start" or "stop"'
                });
            }

            const match = await Match.findById(id);

            if (!match) {
                return res.status(404).json({
                    message: "Match not found"
                });
            }

            if (action === "start") {
                if (match.status !== "live") {
                    return res.status(400).json({
                        message: "Match must be live to start the simulator"
                    });
                }

                if (simulators.has(id)) {
                    return res.status(409).json({
                        message: "Simulator is already running"
                    });
                }

                match.simulatorEnabled = true;
                await match.save();

                const state = {
                    stopped: false,
                    timeout: null,
                    inFlight: null
                };

                simulators.set(id, state);

                scheduleNextDelivery(id, state);

                return res.status(200).json({
                    message: "Match simulator started successfully",
                    matchId: id,
                    interval: "3 seconds",
                    simulatorEnabled: true
                });
            }

            // Stop simulator.
            const state = simulators.get(id);

            if (state) {
                state.stopped = true;

                if (state.timeout) {
                    clearTimeout(state.timeout);
                    state.timeout = null;
                }

                if (state.inFlight) {
                    await state.inFlight;
                }

                simulators.delete(id);
            }

            match.simulatorEnabled = false;
            await match.save();

            return res.status(200).json({
                message: "Match simulator stopped successfully",
                matchId: id,
                simulatorEnabled: false
            });

        } catch (error) {
            console.error(
                "Simulator route error:",
                error.message
            );

            return res.status(500).json({
                message: "Unable to control match simulator"
            });
        }
    }
);

module.exports = router;
