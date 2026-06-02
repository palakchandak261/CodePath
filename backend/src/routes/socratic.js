const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const SocraticSession = require('../models/SocraticSession');
const UserKnowledge = require('../models/UserKnowledge');
const User = require('../models/User');
const { query } = require('../db/postgres');
const socraticEngine = require('../services/socraticEngine');

// XP rewards
const XP_SELF_DISCOVER = 100;
const XP_GUIDED_DISCOVER = 60;
const XP_TEACH_BACK = 80;

// ── POST /api/socratic/start ──────────────────────────────────
router.post('/start', authenticate, async (req, res, next) => {
  try {
    const { conceptId, conceptSlug, question, problemId } = req.body;

    if (!question || question.trim().length < 3) {
      return res.status(400).json({ error: 'Please describe what you need help with' });
    }

    // Get concept details
    const { rows } = await query(`
      SELECT c.name, c.description, c.slug, t.name AS topic_name
      FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE c.id = $1 OR c.slug = $2
    `, [conceptId || null, conceptSlug || '']);

    const concept = rows[0];
    if (!concept) {
      return res.status(404).json({ error: 'Concept not found' });
    }

    // Get user's known misconceptions for this concept
    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });
    const conceptMastery = userKnowledge?.concepts.find(c => c.conceptId === conceptId);
    const misconceptions = conceptMastery?.misconceptions || [];

    // Start AI session
    const aiResponse = await socraticEngine.startSession(
      concept.name,
      concept.description,
      question,
      misconceptions
    );

    // Create session
    const session = await SocraticSession.create({
      userId: req.user._id,
      conceptId: conceptId || rows[0].id,
      conceptName: concept.name,
      problemId: problemId || null,
      initialQuestion: question,
      messages: [
        { role: 'user', content: question },
        {
          role: 'assistant',
          content: aiResponse.message,
          isQuestion: true,
          revealedInsight: aiResponse.revealedInsight,
        },
      ],
      turnCount: 1,
      stage: aiResponse.stage || 'exploration',
    });

    res.status(201).json({
      sessionId: session._id,
      message: aiResponse.message,
      stage: aiResponse.stage,
      hint: aiResponse.hint,
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/socratic/:sessionId/respond ──────────────────────
router.post('/:sessionId/respond', authenticate, async (req, res, next) => {
  try {
    const { message } = req.body;

    if (!message || message.trim().length < 1) {
      return res.status(400).json({ error: 'Message cannot be empty' });
    }

    const session = await SocraticSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
    });

    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    // Add user message
    session.messages.push({ role: 'user', content: message });

    // Get AI response
    const aiResponse = await socraticEngine.continueSession(
      session.conceptName,
      session.messages.map(m => ({ role: m.role, content: m.content })),
      message,
      session.stage
    );

    // Add AI message
    session.messages.push({
      role: 'assistant',
      content: aiResponse.message,
      isQuestion: aiResponse.questionType !== 'confirming',
      revealedInsight: aiResponse.revealedInsight,
    });

    session.turnCount += 1;
    session.stage = aiResponse.stage || session.stage;

    if (aiResponse.revealedInsight) {
      session.insightsReached.push(aiResponse.revealedInsight);
    }

    let xpAwarded = 0;
    let sessionComplete = false;

    // Handle session completion
    if (aiResponse.stage === 'complete') {
      session.status = 'resolved';
      session.resolutionType = 'self_discovered';
      session.completedAt = new Date();
      xpAwarded = XP_SELF_DISCOVER;
      session.xpAwarded = xpAwarded;
      sessionComplete = true;

      // Award XP
      await User.findByIdAndUpdate(req.user._id, { $inc: { xp: xpAwarded } });
    }

    await session.save();

    res.json({
      message: aiResponse.message,
      stage: session.stage,
      hint: aiResponse.hint,
      revealedInsight: aiResponse.revealedInsight,
      sessionComplete,
      xpAwarded,
      turnCount: session.turnCount,
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/socratic/teach-back ─────────────────────────────
// Student explains a concept — AI evaluates
router.post('/teach-back', authenticate, async (req, res, next) => {
  try {
    const { conceptId, conceptSlug, explanation } = req.body;

    if (!explanation || explanation.trim().length < 20) {
      return res.status(400).json({ error: 'Explanation is too short' });
    }

    const { rows } = await query(
      'SELECT name FROM concepts WHERE id = $1 OR slug = $2',
      [conceptId || null, conceptSlug || '']
    );

    if (!rows[0]) return res.status(404).json({ error: 'Concept not found' });

    const evaluation = await socraticEngine.evaluateTeachBack(rows[0].name, explanation);

    // Award XP based on score
    const xpEarned = Math.floor((evaluation.overallScore / 100) * XP_TEACH_BACK);
    await User.findByIdAndUpdate(req.user._id, { $inc: { xp: xpEarned } });

    // Update mastery based on teach-back score
    if (evaluation.overallScore >= 70) {
      const masteryDelta = evaluation.overallScore / 100 * 0.3;
      const uk = await UserKnowledge.findOne({ userId: req.user._id });
      if (uk && conceptId) {
        const existing = uk.concepts.find(c => c.conceptId === conceptId);
        if (existing) {
          existing.masteryScore = Math.min(1, existing.masteryScore + masteryDelta);
        }
        await uk.save();
      }
    }

    res.json({ evaluation, xpEarned });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/socratic/sessions ────────────────────────────────
router.get('/sessions', authenticate, async (req, res, next) => {
  try {
    const sessions = await SocraticSession.find(
      { userId: req.user._id },
      'conceptName stage status turnCount xpAwarded createdAt'
    ).sort({ createdAt: -1 }).limit(20);

    res.json({ sessions });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
