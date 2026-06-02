const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  isQuestion: { type: Boolean, default: false },    // Is this a Socratic question?
  revealedInsight: { type: String, default: null },  // What insight did user reach?
}, { _id: false });

const socraticSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  conceptId: { type: String, required: true },
  conceptName: { type: String, required: true },
  problemId: { type: String, default: null },      // Linked practice problem

  // The original question/confusion from user
  initialQuestion: { type: String, required: true },

  // Conversation state
  messages: [messageSchema],
  turnCount: { type: Number, default: 0 },

  // Socratic progress
  insightsReached: [{ type: String }],  // Milestones the user reached
  stage: {
    type: String,
    enum: ['exploration', 'guided_discovery', 'insight', 'consolidation', 'complete'],
    default: 'exploration',
  },

  // Outcome
  status: {
    type: String,
    enum: ['active', 'resolved', 'abandoned'],
    default: 'active',
  },
  resolutionType: {
    type: String,
    enum: ['self_discovered', 'guided', 'gave_up', null],
    default: null,
  },

  // XP awarded for solving by discovery
  xpAwarded: { type: Number, default: 0 },
  completedAt: { type: Date, default: null },

}, {
  timestamps: true,
});

socraticSessionSchema.index({ userId: 1, status: 1 });
socraticSessionSchema.index({ userId: 1, conceptId: 1 });

const SocraticSession = mongoose.model('SocraticSession', socraticSessionSchema);
module.exports = SocraticSession;
