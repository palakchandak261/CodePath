const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const UserKnowledge = require('../models/UserKnowledge');
const { authenticate } = require('../middleware/auth');

function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// ── POST /api/auth/register ────────────────────────────────────
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, goal, experienceLevel } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const user = await User.create({
      name,
      email,
      password,
      goal: goal || 'placement',
      experienceLevel: experienceLevel || 'beginner',
    });

    // Create empty knowledge state
    await UserKnowledge.create({ userId: user._id, concepts: [] });

    const token = generateToken(user._id);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        xp: user.xp,
        level: user.level,
        streak: user.streak,
        onboardingComplete: user.onboardingComplete,
        diagnosticCompleted: user.diagnosticCompleted,
        goal: user.goal,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/auth/login ───────────────────────────────────────
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    user.updateStreak();
    await user.save();

    const token = generateToken(user._id);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        xp: user.xp,
        level: user.level,
        streak: user.streak,
        onboardingComplete: user.onboardingComplete,
        diagnosticCompleted: user.diagnosticCompleted,
        goal: user.goal,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/auth/me ───────────────────────────────────────────
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

// ── PATCH /api/auth/onboarding ─────────────────────────────────
router.patch('/onboarding', authenticate, async (req, res, next) => {
  try {
    const { goal, targetCompany, targetDate, experienceLevel } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { goal, targetCompany, targetDate, experienceLevel, onboardingComplete: true },
      { new: true, runValidators: true }
    );

    res.json({ user });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
