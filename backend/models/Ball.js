
const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
    {
        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        innings: {
            type: Number,
            required: true,
            min: 1,
            max: 2
        },

        seq: {
            type: Number,
            required: true,
            min: 1
        },

        overNumber: {
            type: Number,
            required: true,
            min: 1
        },

        ballNumber: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        },

        // Total runs scored on this delivery
        runs: {
            type: Number,
            required: true,
            min: 0
        },

        batsmanRuns: {
            type: Number,
            default: 0,
            min: 0
        },

        extras: {
            type: Number,
            default: 0,
            min: 0
        },

        extrasType: {
            type: String,
            enum: ["wide", "no-ball", "bye", "leg-bye", null],
            default: null
        },

        wickets: {
            type: Number,
            default: 0,
            min: 0,
            max: 1
        },

        wicketType: {
            type: String,
            enum: [
                "bowled",
                "caught",
                "lbw",
                "run-out",
                "stumped",
                "hit-wicket",
                "retired-out",
                null
            ],
            default: null
        },

        // Batter facing this delivery
        strikerName: {
            type: String,
            required: true,
            trim: true
        },

        // Other batter at the crease
        nonStrikerName: {
            type: String,
            required: true,
            trim: true
        },

        // Bowler who delivered this ball
        bowlerName: {
            type: String,
            required: true,
            trim: true
        },

        // Batter dismissed, if a wicket falls
        dismissedBatsman: {
            type: String,
            default: null,
            trim: true
        },

        isLegal: {
            type: Boolean,
            default: true
        },

        commentary: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate delivery sequence numbers per match
ballSchema.index(
    { matchId: 1, seq: 1 },
    { unique: true }
);

module.exports = mongoose.model("Ball", ballSchema);
