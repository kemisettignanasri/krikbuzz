const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
    {
        matchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        innings: {
            type: Number,
            required: true,
            min: 1,
            max: 2
        },

        overNumber: {
            type: Number,
            required: true,
            min: 1
        },

        bucket: {
            type: String,
            enum: ["0-5", "6-10", "11+"],
            required: true
        },

        points: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    {
        timestamps: true
    }
);

// One prediction per fan per over per innings
predictionSchema.index(
    {
        matchId: 1,
        userId: 1,
        innings: 1,
        overNumber: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model(
    "Prediction",
    predictionSchema
);
