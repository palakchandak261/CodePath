const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const UserKnowledge = require('../models/UserKnowledge');
const Roadmap = require('../models/Roadmap');
const { generateRoadmap } = require('../services/roadmapGenerator');

// ── POST /api/roadmap/generate ────────────────────────────────
// Generate a fresh personalized roadmap
router.post('/generate', authenticate, async (req, res, next) => {
  try {
    const { goal, durationWeeks = 10 } = req.body;
    const userGoal = goal || req.user.goal || 'placement';

    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });
    if (!userKnowledge) {
      return res.status(400).json({ error: 'Complete the diagnostic first' });
    }

    // Deactivate previous roadmap
    await Roadmap.updateMany({ userId: req.user._id, isActive: true }, { isActive: false });

    // Generate nodes
    const nodes = await generateRoadmap(req.user._id, userKnowledge, {
      goal: userGoal,
      durationWeeks,
    });

    if (nodes.length === 0) {
      return res.status(400).json({ error: 'No concepts to learn — run diagnostic first' });
    }

    const roadmap = await Roadmap.create({
      userId: req.user._id,
      goal: userGoal,
      durationWeeks,
      nodes,
      totalConcepts: nodes.length,
      targetDate: req.user.targetDate,
    });

    // Link roadmap to user knowledge
    await UserKnowledge.updateOne(
      { userId: req.user._id },
      { activeRoadmapId: roadmap._id }
    );

    res.status(201).json({ roadmap });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/roadmap/active ────────────────────────────────────
router.get('/active', authenticate, async (req, res, next) => {
  try {
    const roadmap = await Roadmap.findOne({ userId: req.user._id, isActive: true });
    if (!roadmap) return res.status(404).json({ error: 'No active roadmap' });
    res.json({ roadmap });
  } catch (error) {
    next(error);
  }
});

// ── PATCH /api/roadmap/:id/progress ──────────────────────────
// Mark a concept as complete and advance roadmap
router.patch('/:id/progress', authenticate, async (req, res, next) => {
  try {
    const { conceptId } = req.body;

    const roadmap = await Roadmap.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isActive: true,
    });

    if (!roadmap) return res.status(404).json({ error: 'Roadmap not found' });

    const node = roadmap.markComplete(conceptId);
    if (!node) return res.status(400).json({ error: 'Concept not found in roadmap' });

    await roadmap.save();

    res.json({
      roadmap,
      completedNode: node,
      xpEarned: node.xpReward,
      progressPercent: roadmap.progressPercent,
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/roadmap/history ───────────────────────────────────
router.get('/history', authenticate, async (req, res, next) => {
  try {
    const roadmaps = await Roadmap.find(
      { userId: req.user._id },
      'goal durationWeeks totalConcepts completedConcepts progressPercent createdAt isActive'
    ).sort({ createdAt: -1 });

    res.json({ roadmaps });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
