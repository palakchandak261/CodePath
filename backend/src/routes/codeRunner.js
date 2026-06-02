const router = require('express').Router();
const axios = require('axios');
const { authenticate } = require('../middleware/auth');
const { query } = require('../db/postgres');

const CODE_RUNNER_URL = process.env.CODE_RUNNER_URL || 'http://localhost:8001';

// ── POST /api/code/run ────────────────────────────────────────
// Run code against test cases
router.post('/run', authenticate, async (req, res, next) => {
  try {
    const { code, language, problemId, customInput } = req.body;

    if (!code || !language) {
      return res.status(400).json({ error: 'code and language are required' });
    }

    const supportedLanguages = ['python', 'javascript', 'java', 'cpp', 'c'];
    if (!supportedLanguages.includes(language)) {
      return res.status(400).json({ error: `Language "${language}" not supported` });
    }

    // Get test cases if problemId provided
    let testCases = [];
    if (problemId) {
      const { rows } = await query(
        'SELECT test_cases FROM problems WHERE id = $1',
        [problemId]
      );
      if (rows[0]) {
        testCases = rows[0].test_cases?.filter(tc => !tc.is_hidden) || [];
      }
    }

    // Use custom input if no problem
    if (customInput && testCases.length === 0) {
      testCases = [{ input: customInput, expected_output: null }];
    }

    // Send to code runner service
    const response = await axios.post(`${CODE_RUNNER_URL}/execute`, {
      code,
      language,
      testCases,
      timeoutMs: 10000,
      memoryLimitMb: 128,
    }, { timeout: 15000 });

    res.json(response.data);
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ error: 'Code runner service unavailable' });
    }
    next(error);
  }
});

// ── POST /api/code/submit ─────────────────────────────────────
// Submit solution (runs hidden test cases too)
router.post('/submit', authenticate, async (req, res, next) => {
  try {
    const { code, language, problemId } = req.body;

    if (!code || !language || !problemId) {
      return res.status(400).json({ error: 'code, language, and problemId are required' });
    }

    const { rows } = await query(
      'SELECT test_cases, time_limit_ms, memory_limit_mb, concept_id, xp_reward FROM problems WHERE id = $1',
      [problemId]
    );

    if (!rows[0]) return res.status(404).json({ error: 'Problem not found' });

    const allTestCases = rows[0].test_cases || [];

    const response = await axios.post(`${CODE_RUNNER_URL}/execute`, {
      code,
      language,
      testCases: allTestCases,
      timeoutMs: rows[0].time_limit_ms || 5000,
      memoryLimitMb: rows[0].memory_limit_mb || 128,
    }, { timeout: 20000 });

    const result = response.data;
    const allPassed = result.testResults?.every(tr => tr.passed) || false;

    // Award XP on successful submission
    let xpEarned = 0;
    if (allPassed) {
      xpEarned = rows[0].xp_reward || 50;
      const User = require('../models/User');
      await User.findByIdAndUpdate(req.user._id, { $inc: { xp: xpEarned } });
    }

    res.json({ ...result, allPassed, xpEarned });
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      return res.status(503).json({ error: 'Code runner service unavailable' });
    }
    next(error);
  }
});

module.exports = router;
