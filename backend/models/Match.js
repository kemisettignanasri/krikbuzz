
const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
    {
        team1: {
            name: {
                type: String,
                required: true
            },
            shortName: {
                type: String,
                required: true
            }
        },

        team2: {
            name: {
                type: String,
                required: true
            },
            shortName: {
                type: String,
                required: true
            }
        },

        status: {
            type: String,
            enum: ["scheduled", "live", "completed"],
            default: "scheduled"
        },

        currentInnings: {
            type: Number,
            default: 1,
            min: 1,
            max: 2
        },

        oversLimit: {
            type: Number,
            default: 20,
            min: 1
        },

        simulatorEnabled: {
            type: Boolean,
            default: false
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Match", matchSchema);
