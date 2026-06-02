const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const UserKnowledge = require('../models/UserKnowledge');
const User = require('../models/User');
const { getDueCount } = require('../services/spacedRepetition');

// ── GET /api/progress/dashboard ───────────────────────────────
// Full dashboard data
router.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const [user, userKnowledge, dueCount] = await Promise.all([
      User.findById(req.user._id),
      UserKnowledge.findOne({ userId: req.user._id }),
      getDueCount(req.user._id.toString()),
    ]);

    const mastered = userKnowledge?.concepts.filter(c => c.masteryLevel === 'mastered').length || 0;
    const proficient = userKnowledge?.concepts.filter(c => c.masteryLevel === 'proficient').length || 0;
    const learning = userKnowledge?.concepts.filter(c => c.masteryLevel === 'learning').length || 0;
    const total = userKnowledge?.concepts.length || 0;

    res.json({
      user: {
        name: user.name,
        xp: user.xp,
        level: user.level,
        streak: user.streak,
        longestStreak: user.longestStreak,
        badges: user.badges,
        goal: user.goal,
        diagnosticCompleted: user.diagnosticCompleted,
      },
      knowledge: {
        total,
        mastered,
        proficient,
        learning,
        notStarted: total - mastered - proficient - learning,
        globalTheta: userKnowledge?.globalTheta || 0,
      },
      dueReviews: dueCount,
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/progress/knowledge-map ──────────────────────────
// Full knowledge map for D3.js visualization
router.get('/knowledge-map', authenticate, async (req, res, next) => {
  try {
    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });
    if (!userKnowledge) return res.json({ concepts: [] });

    res.json({
      concepts: userKnowledge.concepts,
      globalTheta: userKnowledge.globalTheta,
      lastUpdated: userKnowledge.updatedAt,
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/progress/leaderboard ────────────────────────────
router.get('/leaderboard', authenticate, async (req, res, next) => {
  try {
    const users = await User.find(
      { role: 'student' },
      'name xp level streak badges'
    ).sort({ xp: -1 }).limit(50);

    const leaderboard = users.map((u, idx) => ({
      rank: idx + 1,
      name: u.name,
      xp: u.xp,
      level: u.level,
      streak: u.streak,
      isCurrentUser: u._id.toString() === req.user._id.toString(),
    }));

    res.json({ leaderboard });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
