const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const BattleRoom = require('../models/BattleRoom');
const User = require('../models/User');
const { query } = require('../db/postgres');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Generate a 6-char room code
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// ── POST /api/battle/create ───────────────────────────────────
router.post('/create', authenticate, async (req, res, next) => {
  try {
    const { problemId, codingTimeSeconds = 1800, reviewTimeSeconds = 600 } = req.body;

    // Get problem details
    const { rows } = await query(
      'SELECT id, title, difficulty_label FROM problems WHERE id = $1',
      [problemId]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Problem not found' });

    // Generate unique room code
    let roomCode;
    let attempts = 0;
    do {
      roomCode = generateRoomCode();
      const existing = await BattleRoom.findOne({ roomCode });
      if (!existing) break;
      attempts++;
    } while (attempts < 10);

    const room = await BattleRoom.create({
      roomCode,
      problemId,
      problemTitle: rows[0].title,
      problemDifficulty: rows[0].difficulty_label,
      participants: [{
        userId: req.user._id,
        name: req.user.name,
        role: 'coder',
        connected: false,
      }],
      codingTimeSeconds,
      reviewTimeSeconds,
    });

    res.status(201).json({ room, roomCode });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/battle/join ─────────────────────────────────────
router.post('/join', authenticate, async (req, res, next) => {
  try {
    const { roomCode } = req.body;

    const room = await BattleRoom.findOne({ roomCode: roomCode.toUpperCase() });
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (room.participants.length >= 2) {
      return res.status(400).json({ error: 'Room is full' });
    }
    if (room.status !== 'waiting') {
      return res.status(400).json({ error: 'Room is no longer accepting players' });
    }

    // Check not already in room
    const alreadyIn = room.participants.find(
      p => p.userId.toString() === req.user._id.toString()
    );
    if (alreadyIn) {
      return res.json({ room, alreadyJoined: true });
    }

    room.participants.push({
      userId: req.user._id,
      name: req.user.name,
      role: 'reviewer',  // Second player is reviewer
    });
    room.status = 'active';
    room.currentPhase = 'coding';
    room.startedAt = new Date();
    await room.save();

    res.json({ room });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/battle/:roomCode ─────────────────────────────────
router.get('/:roomCode', authenticate, async (req, res, next) => {
  try {
    const room = await BattleRoom.findOne({
      roomCode: req.params.roomCode.toUpperCase(),
    });

    if (!room) return res.status(404).json({ error: 'Room not found' });

    // Get problem details
    const { rows } = await query(
      'SELECT id, title, description, difficulty, difficulty_label, starter_code, test_cases, hints FROM problems WHERE id = $1',
      [room.problemId]
    );

    res.json({ room, problem: rows[0] || null });
  } catch (error) {
    next(error);
  }
});

// ── POST /api/battle/:roomCode/debrief ────────────────────────
// Generate AI debrief for a completed battle
router.post('/:roomCode/debrief', authenticate, async (req, res, next) => {
  try {
    const room = await BattleRoom.findOne({
      roomCode: req.params.roomCode.toUpperCase(),
    });

    if (!room) return res.status(404).json({ error: 'Room not found' });

    const coder = room.participants.find(p => p.role === 'coder');
    const reviewer = room.participants.find(p => p.role === 'reviewer');

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `You are an expert CS mentor debriefing a collaborative coding session.

Problem: ${room.problemTitle}

Coder's solution:
\`\`\`
${coder?.code || '(no code submitted)'}
\`\`\`

Reviewer's comments: ${reviewer?.reviewComments?.join('. ') || '(no comments)'}

Provide a constructive debrief in JSON format:
{
  "summary": "2-3 sentence overview of what happened",
  "coderFeedback": "Specific feedback for the coder — what worked, what didn't, how to improve",
  "reviewerFeedback": "Specific feedback for the reviewer — quality of their review",
  "keyInsights": ["3-4 key learning points from this session"],
  "codeQuality": {
    "correctness": 0-100,
    "efficiency": 0-100,
    "readability": 0-100
  },
  "suggestedTopics": ["topics both students should review based on this session"]
}`;

    const result = await model.generateContent(prompt);
    let debrief;
    try {
      const text = result.response.text().trim()
        .replace(/^```json?\n?/i, '').replace(/\n?```$/i, '');
      debrief = JSON.parse(text);
    } catch {
      debrief = { summary: result.response.text() };
    }

    room.aiDebrief = { ...debrief, generatedAt: new Date() };
    room.status = 'completed';
    room.completedAt = new Date();
    room.currentPhase = 'debrief';
    await room.save();

    // Award XP to both participants
    const xpEarned = 75;
    for (const p of room.participants) {
      await User.findByIdAndUpdate(p.userId, { $inc: { xp: xpEarned } });
    }

    res.json({ debrief, xpEarned });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
