const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema({
  questionId: { type: String, required: true },
  conceptId: { type: String, required: true },
  selectedOption: { type: String },           // For MCQ
  codeAnswer: { type: String },               // For code questions
  isCorrect: { type: Boolean, required: true },
  timeSpentSeconds: { type: Number, default: 0 },
  irtTheta: { type: Number },                 // Theta estimate after this response
  confidenceUpdate: { type: Number },         // How much this changed confidence
  misconceptionTag: { type: String, default: null }, // If wrong, which misconception
}, { _id: false });

const diagnosticSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  status: {
    type: String,
    enum: ['in_progress', 'completed', 'abandoned'],
    default: 'in_progress',
  },

  // IRT state — tracks current ability estimate
  currentTheta: { type: Number, default: 0 },      // -3 to 3
  thetaHistory: [{ type: Number }],                 // Track convergence
  standardError: { type: Number, default: 1.0 },   // SE of theta estimate

  // Adaptive testing state
  questionsAnswered: { type: Number, default: 0 },
  maxQuestions: { type: Number, default: 30 },
  targetSE: { type: Number, default: 0.3 },        // Stop when SE < this
  conceptsAssessed: [{ type: String }],

  // All responses
  responses: [responseSchema],

  // Results (populated on completion)
  results: {
    knowledgeMap: [{          // Per-concept mastery results
      conceptId: String,
      conceptName: String,
      topicName: String,
      masteryLevel: String,
      masteryScore: Number,
      irtTheta: Number,
      misconceptions: [String],
    }],
    strongConcepts: [String], // Concept IDs
    weakConcepts: [String],   // Concept IDs (the gaps)
    globalTheta: Number,
    totalConcepts: Number,
    masteredCount: Number,
    gapCount: Number,
    diagnosticSummary: String, // AI-generated summary
  },

  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
  durationMinutes: { type: Number, default: null },

}, {
  timestamps: true,
});

diagnosticSessionSchema.index({ userId: 1, status: 1 });
diagnosticSessionSchema.index({ userId: 1, createdAt: -1 });

const DiagnosticSession = mongoose.model('DiagnosticSession', diagnosticSessionSchema);
module.exports = DiagnosticSession;
