const Prediction = require("../models/Prediction");
const Ball = require("../models/Ball");

// Calculate prediction results after an over is completed
const settleOverPredictions = async (matchId, innings, overNumber) => {

    // Get all deliveries in the completed over
    const balls = await Ball.find({
        matchId,
        innings,
        overNumber
    }).lean();

    // Calculate total runs scored in the over
    const totalRuns = balls.reduce(
        (sum, ball) => sum + ball.runs,
        0
    );

    // Determine the correct prediction bucket
    let correctBucket;

    if (totalRuns <= 5) {
        correctBucket = "0-5";
    } else if (totalRuns <= 10) {
        correctBucket = "6-10";
    } else {
        correctBucket = "11+";
    }

    // Find all predictions for this over
    const predictions = await Prediction.find({
        matchId,
        innings,
        overNumber
    });

    // Award points
    for (const prediction of predictions) {
        const buckets = ["0-5", "6-10", "11+"];

        const predictedIndex = buckets.indexOf(prediction.bucket);
        const correctIndex = buckets.indexOf(correctBucket);

        const distance = Math.abs(predictedIndex - correctIndex);

        prediction.points =
        distance === 0 ? 10 :
        distance === 1 ? 3 : 0;

        await prediction.save();
    }

    return {
        totalRuns,
        correctBucket,
        predictionsUpdated: predictions.length
    };
};


// Generate match leaderboard
const getLeaderboard = async (matchId) => {

    const leaderboard = await Prediction.aggregate([
        {
            $match: {
                matchId: matchId
            }
        },
        {
            $group: {
                _id: "$userId",
                totalPoints: { $sum: "$points" },
                totalPredictions: { $sum: 1 }
            }
        },
        {
            $lookup: {
                from: "users",
                localField: "_id",
                foreignField: "_id",
                as: "user"
            }
        },
        {
            $unwind: "$user"
        },
        {
            $project: {
                _id: 0,
                userId: "$_id",
                name: "$user.name",
                totalPoints: 1,
                totalPredictions: 1
            }
        },
        {
            $sort: {
                totalPoints: -1
            }
        }
    ]);

    return leaderboard;
};


module.exports = {
    settleOverPredictions,
    getLeaderboard
};
