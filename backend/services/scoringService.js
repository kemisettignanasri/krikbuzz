
const Ball = require("../models/Ball");

// =====================================================
// 1. CALCULATE CURRENT SCOREBOARD
// =====================================================

const calculateScore = async (matchId, innings) => {
    const balls = await Ball.find({
        matchId,
        innings
    })
        .sort({ seq: 1 })
        .lean();

    const totalRuns = balls.reduce(
        (sum, ball) => sum + ball.runs,
        0
    );

    const totalWickets = balls.reduce(
        (sum, ball) => sum + ball.wickets,
        0
    );

    const legalBalls = balls.filter(
        ball => ball.isLegal
    ).length;

    const completedOvers = Math.floor(legalBalls / 6);
    const remainingBalls = legalBalls % 6;

    const overs = `${completedOvers}.${remainingBalls}`;

    const runRate = legalBalls === 0
        ? 0
        : Number((totalRuns / (legalBalls / 6)).toFixed(2));

    return {
        runs: totalRuns,
        wickets: totalWickets,
        overs,
        legalBalls,
        runRate,
        totalDeliveries: balls.length
    };
};


// =====================================================
// 2. CALCULATE INDIVIDUAL BOWLING STATISTICS
// =====================================================

const calculateBowlingStats = async (matchId, innings) => {
    const balls = await Ball.find({
        matchId,
        innings,
        bowlerName: { $exists: true, $ne: "" }
    })
        .sort({ seq: 1 })
        .lean();

    const bowlingStats = {};

    balls.forEach(ball => {
        const bowler = ball.bowlerName;

        if (!bowlingStats[bowler]) {
            bowlingStats[bowler] = {
                bowlerName: bowler,
                legalBalls: 0,
                overs: "0.0",
                runsConceded: 0,
                wickets: 0,
                economy: 0
            };
        }

        const stats = bowlingStats[bowler];

        if (ball.isLegal) {
            stats.legalBalls += 1;
        }

        const bowlerRuns =
            ball.runs -
            (["bye", "leg-bye"].includes(ball.extrasType)
                ? ball.extras
                : 0);

        stats.runsConceded += bowlerRuns;

        const uncreditedWickets = ["run-out", "retired-out"];

        if (
            ball.wickets === 1 &&
            !uncreditedWickets.includes(ball.wicketType)
        ) {
            stats.wickets += 1;
        }
    });

    return Object.values(bowlingStats).map(stats => {
        const completedOvers = Math.floor(stats.legalBalls / 6);
        const remainingBalls = stats.legalBalls % 6;

        stats.overs = `${completedOvers}.${remainingBalls}`;

        const oversBowled = stats.legalBalls / 6;

        stats.economy = oversBowled === 0
            ? 0
            : Number(
                (stats.runsConceded / oversBowled).toFixed(2)
            );

        return stats;
    });
};


// =====================================================
// 3. CALCULATE INDIVIDUAL BATTING STATISTICS
// =====================================================

const calculateBattingStats = async (matchId, innings) => {
    const balls = await Ball.find({
        matchId,
        innings,
        strikerName: { $exists: true, $ne: "" }
    })
        .sort({ seq: 1 })
        .lean();

    const battingStats = {};

    balls.forEach(ball => {
        const batter = ball.strikerName;

        if (!battingStats[batter]) {
            battingStats[batter] = {
                batterName: batter,
                runs: 0,
                ballsFaced: 0,
                fours: 0,
                sixes: 0,
                strikeRate: 0,
                dismissed: false
            };
        }

        const stats = battingStats[batter];

        // Add runs scored by the striker
        stats.runs += ball.batsmanRuns || 0;

        // A wide does not count as a ball faced
        if (ball.extrasType !== "wide") {
            stats.ballsFaced += 1;
        }

        // Count boundaries
        if (ball.batsmanRuns === 4) {
            stats.fours += 1;
        }

        if (ball.batsmanRuns === 6) {
            stats.sixes += 1;
        }

        // Check whether this batter was dismissed
        if (
            ball.wickets === 1 &&
            ball.dismissedBatsman === batter
        ) {
            stats.dismissed = true;
        }
    });

    // Calculate strike rate
    return Object.values(battingStats).map(stats => {
        stats.strikeRate = stats.ballsFaced === 0
            ? 0
            : Number(
                ((stats.runs / stats.ballsFaced) * 100).toFixed(2)
            );

        return stats;
    });
};


// =====================================================
// EXPORT FUNCTIONS
// =====================================================

module.exports = {
    calculateScore,
    calculateBowlingStats,
    calculateBattingStats
};
