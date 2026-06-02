const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { query } = require('../db/postgres');
const DiagnosticSession = require('../models/DiagnosticSession');
const UserKnowledge = require('../models/UserKnowledge');
const User = require('../models/User');
const irt = require('../services/irtEngine');

// ── POST /api/diagnostic/start ────────────────────────────────
// Start a new diagnostic session
router.post('/start', authenticate, async (req, res, next) => {
  try {
    // Check for existing incomplete session
    const existing = await DiagnosticSession.findOne({
      userId: req.user._id,
      status: 'in_progress',
    });

    if (existing) {
      return res.json({ sessionId: existing._id, resumed: true, session: existing });
    }

    const session = await DiagnosticSession.create({
      userId: req.user._id,
      currentTheta: 0,
      thetaHistory: [0],
      standardError: 1.0,
    });

    res.status(201).json({ sessionId: session._id, session });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/diagnostic/:sessionId/next-question ──────────────
// Get the next adaptive question based on current theta
router.get('/:sessionId/next-question', authenticate, async (req, res, next) => {
  try {
    const session = await DiagnosticSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
    });

    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'in_progress') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    // Check stop conditions
    const administeredItems = session.responses.map(r => ({
      a: r.irtDiscrimination || 1.0,
      b: r.irtDifficulty || 0.0,
      c: r.irtGuessing || 0.25,
    }));

    const stopCheck = irt.shouldStop(
      session.currentTheta,
      administeredItems,
      session.maxQuestions,
      session.targetSE
    );

    if (stopCheck.stop) {
      return res.json({ finished: true, reason: stopCheck.reason, sessionId: session._id });
    }

    // Get candidate questions (all active, not yet answered)
    const usedIds = new Set(session.responses.map(r => r.questionId));

    const { rows: candidates } = await query(`
      SELECT 
        dq.id, dq.question_text, dq.question_type, dq.options,
        dq.irt_difficulty AS b, dq.irt_discrimination AS a, dq.irt_guessing AS c,
        c.id AS concept_id, c.name AS concept_name, c.slug AS concept_slug,
        t.name AS topic_name
      FROM diagnostic_questions dq
      JOIN concepts c ON c.id = dq.concept_id
      JOIN topics t ON t.id = c.topic_id
      WHERE dq.is_active = true
      ORDER BY RANDOM()
      LIMIT 200
    `);

    if (candidates.length === 0) {
      return res.json({ finished: true, reason: 'no_more_questions' });
    }

    // Filter out already-used questions
    const available = candidates.filter(q => !usedIds.has(q.id));
    if (available.length === 0) {
      return res.json({ finished: true, reason: 'no_more_questions' });
    }

    // IRT item selection — maximum information at current theta
    const items = available.map(q => ({
      id: q.id,
      a: parseFloat(q.a) || 1.0,
      b: parseFloat(q.b) || 0.0,
      c: parseFloat(q.c) || 0.25,
      conceptId: q.concept_id,
    }));

    const bestItem = irt.selectNextItem(session.currentTheta, items, usedIds);
    if (!bestItem) {
      return res.json({ finished: true, reason: 'no_more_questions' });
    }

    const question = available.find(q => q.id === bestItem.id);

    // Calculate expected probability at current theta (for UX display)
    const expectedP = irt.probability(session.currentTheta, bestItem.a, bestItem.b, bestItem.c);

    res.json({
      finished: false,
      question: {
        id: question.id,
        text: question.question_text,
        type: question.question_type,
        options: question.options,
        conceptId: question.concept_id,
        conceptName: question.concept_name,
        topicName: question.topic_name,
      },
      progress: {
        answered: session.questionsAnswered,
        maxQuestions: session.maxQuestions,
        theta: session.currentTheta,
        standardError: session.standardError,
        expectedDifficulty: expectedP > 0.7 ? 'easy' : expectedP > 0.4 ? 'medium' : 'hard',
      },
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/diagnostic/:sessionId/answer ────────────────────
// Submit an answer and update theta via IRT
router.post('/:sessionId/answer', authenticate, async (req, res, next) => {
  try {
    const { questionId, selectedOption, codeAnswer, timeSpentSeconds } = req.body;

    const session = await DiagnosticSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
    });

    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'in_progress') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    // Get the question with answer
    const { rows } = await query(`
      SELECT dq.*, c.id AS concept_id, c.name AS concept_name
      FROM diagnostic_questions dq
      JOIN concepts c ON c.id = dq.concept_id
      WHERE dq.id = $1
    `, [questionId]);

    if (!rows[0]) return res.status(404).json({ error: 'Question not found' });
    const q = rows[0];

    // Evaluate correctness
    let isCorrect = false;
    let misconceptionTag = null;

    if (q.question_type === 'mcq' && q.options) {
      const chosen = q.options.find(o => o.text === selectedOption || o.id === selectedOption);
      isCorrect = chosen?.is_correct || false;
      if (!isCorrect && chosen) {
        misconceptionTag = chosen.misconception_tag || null;
      }
    } else if (q.question_type === 'true_false') {
      isCorrect = selectedOption?.toLowerCase() === q.correct_answer?.toLowerCase();
    } else if (q.question_type === 'short_answer') {
      // Simple string match — in production, use AI to evaluate
      isCorrect = selectedOption?.toLowerCase().trim() === q.correct_answer?.toLowerCase().trim();
    }

    // Update IRT estimates using MLE
    const allResponses = [
      ...session.responses.map(r => ({
        a: r.irtDiscrimination || 1.0,
        b: r.irtDifficulty || 0.0,
        c: r.irtGuessing || 0.25,
        correct: r.isCorrect,
      })),
      {
        a: parseFloat(q.irt_discrimination) || 1.0,
        b: parseFloat(q.irt_difficulty) || 0.0,
        c: parseFloat(q.irt_guessing) || 0.25,
        correct: isCorrect,
      },
    ];

    const newTheta = irt.estimateTheta(allResponses, session.currentTheta);
    const administeredItems = allResponses;
    const se = irt.standardError(newTheta, administeredItems);

    // Update session
    session.responses.push({
      questionId,
      conceptId: q.concept_id,
      selectedOption,
      codeAnswer,
      isCorrect,
      timeSpentSeconds: timeSpentSeconds || 0,
      irtTheta: newTheta,
      misconceptionTag,
      irtDifficulty: parseFloat(q.irt_difficulty),
      irtDiscrimination: parseFloat(q.irt_discrimination),
      irtGuessing: parseFloat(q.irt_guessing),
    });

    session.currentTheta = newTheta;
    session.thetaHistory.push(newTheta);
    session.standardError = se;
    session.questionsAnswered += 1;

    if (!session.conceptsAssessed.includes(q.concept_id)) {
      session.conceptsAssessed.push(q.concept_id);
    }

    await session.save();

    // Update question stats
    await query(`
      UPDATE diagnostic_questions
      SET times_answered = times_answered + 1,
          times_correct = times_correct + $1
      WHERE id = $2
    `, [isCorrect ? 1 : 0, questionId]);

    res.json({
      isCorrect,
      explanation: q.explanation,
      misconceptionTag,
      updatedTheta: newTheta,
      standardError: se,
      questionsAnswered: session.questionsAnswered,
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/diagnostic/:sessionId/complete ──────────────────
// Finalize diagnostic and compute Knowledge DNA
router.post('/:sessionId/complete', authenticate, async (req, res, next) => {
  try {
    const session = await DiagnosticSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
    });

    if (!session) return res.status(404).json({ error: 'Session not found' });

    // Group responses by concept, compute per-concept theta
    const conceptResponses = {};
    for (const r of session.responses) {
      if (!conceptResponses[r.conceptId]) {
        conceptResponses[r.conceptId] = {
          responses: [],
          misconceptions: [],
        };
      }
      conceptResponses[r.conceptId].responses.push({
        a: r.irtDiscrimination || 1.0,
        b: r.irtDifficulty || 0.0,
        c: r.irtGuessing || 0.25,
        correct: r.isCorrect,
      });
      if (r.misconceptionTag) {
        conceptResponses[r.conceptId].misconceptions.push(r.misconceptionTag);
      }
    }

    // Get concept metadata from PostgreSQL
    const conceptIds = Object.keys(conceptResponses);
    const { rows: concepts } = await query(`
      SELECT c.id, c.name, c.slug, t.name AS topic_name
      FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE c.id = ANY($1::uuid[])
    `, [conceptIds]);

    const conceptMap = {};
    for (const c of concepts) conceptMap[c.id] = c;

    // Build knowledge map
    const knowledgeMap = [];
    const weakConcepts = [];
    const strongConcepts = [];

    for (const [conceptId, data] of Object.entries(conceptResponses)) {
      const theta = irt.estimateTheta(data.responses, 0);
      const mastery = irt.thetaToMastery(theta);
      const level = irt.thetaToLevel(theta);
      const concept = conceptMap[conceptId] || {};

      const entry = {
        conceptId,
        conceptName: concept.name || 'Unknown',
        topicName: concept.topic_name || 'Unknown',
        masteryLevel: level,
        masteryScore: Math.round(mastery * 100) / 100,
        irtTheta: Math.round(theta * 100) / 100,
        misconceptions: [...new Set(data.misconceptions)],
      };

      knowledgeMap.push(entry);

      if (mastery < 0.5) weakConcepts.push(conceptId);
      else strongConcepts.push(conceptId);
    }

    const globalTheta = session.currentTheta;

    // Update UserKnowledge
    const userKnowledge = await UserKnowledge.findOne({ userId: req.user._id });
    if (userKnowledge) {
      for (const entry of knowledgeMap) {
        userKnowledge.updateMastery(entry.conceptId, entry.masteryScore, entry.irtTheta);
        const cm = userKnowledge.concepts.find(c => c.conceptId === entry.conceptId);
        if (cm) {
          cm.conceptSlug = conceptMap[entry.conceptId]?.slug || '';
          cm.topicId = '';
          cm.misconceptions = entry.misconceptions;
          cm.diagnosedAt = new Date();
          cm.diagnosisConfidence = 1 - session.standardError;
        }
      }
      userKnowledge.globalTheta = globalTheta;
      await userKnowledge.save();
    }

    // Finalize session
    session.status = 'completed';
    session.completedAt = new Date();
    session.durationMinutes = Math.round(
      (new Date() - session.startedAt) / 60000
    );
    session.results = {
      knowledgeMap,
      weakConcepts,
      strongConcepts,
      globalTheta,
      totalConcepts: knowledgeMap.length,
      masteredCount: knowledgeMap.filter(k => k.masteryLevel === 'mastered').length,
      gapCount: weakConcepts.length,
    };
    await session.save();

    // Mark user's diagnostic as complete
    await User.findByIdAndUpdate(req.user._id, {
      diagnosticCompleted: true,
      diagnosticCompletedAt: new Date(),
      $inc: { knowledgeDNAVersion: 1 },
    });

    res.json({
      sessionId: session._id,
      results: session.results,
      durationMinutes: session.durationMinutes,
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/diagnostic/results/latest ────────────────────────
router.get('/results/latest', authenticate, async (req, res, next) => {
  try {
    const session = await DiagnosticSession.findOne(
      { userId: req.user._id, status: 'completed' },
      null,
      { sort: { completedAt: -1 } }
    );

    if (!session) {
      return res.status(404).json({ error: 'No completed diagnostic found' });
    }

    res.json({ results: session.results, completedAt: session.completedAt });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
