const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['coder', 'reviewer'], required: true },
  code: { type: String, default: '' },
  language: { type: String, default: 'python' },
  testsPassed: { type: Number, default: 0 },
  totalTests: { type: Number, default: 0 },
  xpEarned: { type: Number, default: 0 },
  reviewComments: [{ type: String }],
  connected: { type: Boolean, default: false },
}, { _id: false });

const battleRoomSchema = new mongoose.Schema({
  roomCode: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    match: /^[A-Z0-9]{6}$/,
  },

  problemId: { type: String, required: true },
  problemTitle: { type: String, required: true },
  problemDifficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'] },

  participants: [participantSchema],

  status: {
    type: String,
    enum: ['waiting', 'active', 'reviewing', 'completed', 'abandoned'],
    default: 'waiting',
  },

  // Battle phases
  currentPhase: {
    type: String,
    enum: ['lobby', 'coding', 'review', 'debrief'],
    default: 'lobby',
  },
  codingTimeSeconds: { type: Number, default: 1800 }, // 30 min default
  reviewTimeSeconds: { type: Number, default: 600 },  // 10 min

  // AI debrief
  aiDebrief: {
    summary: { type: String, default: null },
    coderFeedback: { type: String, default: null },
    reviewerFeedback: { type: String, default: null },
    keyInsights: [{ type: String }],
    generatedAt: { type: Date, default: null },
  },

  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours
  },

}, {
  timestamps: true,
});

battleRoomSchema.index({ roomCode: 1 });
battleRoomSchema.index({ 'participants.userId': 1 });
battleRoomSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

const BattleRoom = mongoose.model('BattleRoom', battleRoomSchema);
module.exports = BattleRoom;
