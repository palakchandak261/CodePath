const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const UserKnowledge = require('../models/UserKnowledge');
const User = require('../models/User');
const { query } = require('../db/postgres');
const sr = require('../services/spacedRepetition');

// ── GET /api/spaced-rep/due ───────────────────────────────────
// Get all concepts due for review today
router.get('/due', authenticate, async (req, res, next) => {
  try {
    const dueConceptIds = await sr.getDueReviews(req.user._id.toString(), 20);

    if (dueConceptIds.length === 0) {
      return res.json({ dueReviews: [], count: 0 });
    }

    // Get concept details
    const { rows } = await query(`
      SELECT c.id, c.name, c.slug, c.difficulty, c.estimated_minutes,
             t.name AS topic_name
      FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE c.id = ANY($1::uuid[]) AND c.is_active = true
    `, [dueConceptIds]);

    // Get SR state from UserKnowledge
    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });

    const dueReviews = rows.map(concept => {
      const srState = userKnowledge?.concepts
        .find(c => c.conceptId === concept.id)?.srState;

      return {
        ...concept,
        srState: srState || {},
        reviewType: srState?.repetitions === 0 ? 'new' : 'review',
      };
    });

    res.json({ dueReviews, count: dueReviews.length });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/spaced-rep/due/count ─────────────────────────────
router.get('/due/count', authenticate, async (req, res, next) => {
  try {
    const count = await sr.getDueCount(req.user._id.toString());
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/spaced-rep/review ───────────────────────────────
// Submit a review result and update SM-2 state
router.post('/review', authenticate, async (req, res, next) => {
  try {
    const {
      conceptId,
      correct,
      timeSpentSeconds = 60,
      usedHint = false,
      expectedTimeSeconds = 60,
    } = req.body;

    if (!conceptId || correct === undefined) {
      return res.status(400).json({ error: 'conceptId and correct are required' });
    }

    const quality = sr.calculateQuality(correct, timeSpentSeconds, expectedTimeSeconds, usedHint);

    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });
    if (!userKnowledge) {
      return res.status(404).json({ error: 'User knowledge not found' });
    }

    let conceptEntry = userKnowledge.concepts.find(c => c.conceptId === conceptId);
    if (!conceptEntry) {
      // First time reviewing this concept
      userKnowledge.concepts.push({
        conceptId,
        conceptSlug: '',
        topicId: '',
        srState: { easeFactor: 2.5, interval: 1, repetitions: 0 },
      });
      conceptEntry = userKnowledge.concepts[userKnowledge.concepts.length - 1];
    }

    // Update SM-2 state
    const newSRState = sr.updateSM2(conceptEntry.srState, quality);
    conceptEntry.srState = { ...conceptEntry.srState, ...newSRState };
    conceptEntry.totalAttempts += 1;
    if (correct) conceptEntry.correctAttempts += 1;
    conceptEntry.lastAttemptAt = new Date();

    // Update mastery score based on review performance
    const masteryDelta = quality >= 4 ? 0.05 : quality >= 3 ? 0.02 : -0.05;
    conceptEntry.masteryScore = Math.max(0, Math.min(1, conceptEntry.masteryScore + masteryDelta));

    await userKnowledge.save();

    // Schedule next review in Redis
    await sr.removeFromQueue(req.user._id.toString(), conceptId);
    await sr.scheduleReview(req.user._id.toString(), conceptId, newSRState.nextReviewDate);

    // Award XP for completing a review
    const xpEarned = quality >= 4 ? 20 : quality >= 3 ? 10 : 5;
    await User.findByIdAndUpdate(req.user._id, { $inc: { xp: xpEarned } });

    res.json({
      quality,
      newSRState,
      nextReviewDate: newSRState.nextReviewDate,
      intervalDays: newSRState.interval,
      xpEarned,
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/spaced-rep/schedule ─────────────────────────────
// Seed the review schedule (call after roadmap generation)
router.post('/schedule', authenticate, async (req, res, next) => {
  try {
    const { conceptIds } = req.body;
    if (!Array.isArray(conceptIds) || conceptIds.length === 0) {
      return res.status(400).json({ error: 'conceptIds array required' });
    }

    await sr.seedInitialSchedule(req.user._id.toString(), conceptIds);
    res.json({ scheduled: conceptIds.length });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
