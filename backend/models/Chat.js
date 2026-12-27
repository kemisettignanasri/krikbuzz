
const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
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

        username: {
            type: String,
            required: true
        },

        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500
        },

        isModerated: {
            type: Boolean,
            default: false
        },

        isBlocked: {
            type: Boolean,
            default: false
        },

        moderationReason: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Retrieve match messages in chronological order
chatSchema.index({
    matchId: 1,
    createdAt: 1
});

module.exports = mongoose.model("Chat", chatSchema);
