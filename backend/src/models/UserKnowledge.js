const mongoose = require('mongoose');

/**
 * Stores per-user mastery state for every concept.
 * This IS the Knowledge DNA — the full knowledge graph state for a user.
 */
const conceptMasterySchema = new mongoose.Schema({
  conceptId: { type: String, required: true },   // UUID from PostgreSQL
  conceptSlug: { type: String, required: true },
  topicId: { type: String, required: true },

  // Mastery state
  masteryLevel: {
    type: String,
    enum: ['not_started', 'introduced', 'learning', 'proficient', 'mastered'],
    default: 'not_started',
  },
  masteryScore: { type: Number, default: 0, min: 0, max: 1 }, // 0.0 to 1.0

  // IRT theta estimate for this concept (the user's ability estimate)
  irtTheta: { type: Number, default: 0 }, // -3 to 3

  // Diagnostic result
  diagnosedAt: { type: Date, default: null },
  diagnosisConfidence: { type: Number, default: 0, min: 0, max: 1 },

  // Spaced repetition state (SM-2)
  srState: {
    easeFactor: { type: Number, default: 2.5 },
    interval: { type: Number, default: 1 },      // days
    repetitions: { type: Number, default: 0 },
    nextReviewDate: { type: Date, default: null },
    lastReviewDate: { type: Date, default: null },
    lastQuality: { type: Number, default: null }, // 0-5
  },

  // Practice history summary
  totalAttempts: { type: Number, default: 0 },
  correctAttempts: { type: Number, default: 0 },
  lastAttemptAt: { type: Date, default: null },

  // Misconception tracking
  misconceptions: [{ type: String }], // tags of known misconceptions

}, { _id: false });

const userKnowledgeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },

  // Per-concept mastery map
  concepts: [conceptMasterySchema],

  // Overall stats
  totalMastered: { type: Number, default: 0 },
  totalProficient: { type: Number, default: 0 },
  totalLearning: { type: Number, default: 0 },

  // Global IRT ability estimate (across all topics)
  globalTheta: { type: Number, default: 0 },

  // Current active roadmap
  activeRoadmapId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', default: null },

}, {
  timestamps: true,
});

// ── Indexes ───────────────────────────────────────────────────
userKnowledgeSchema.index({ userId: 1 });
userKnowledgeSchema.index({ 'concepts.conceptId': 1 });
userKnowledgeSchema.index({ 'concepts.srState.nextReviewDate': 1 }); // For due reviews

// ── Method: get concept mastery ───────────────────────────────
userKnowledgeSchema.methods.getConceptMastery = function (conceptId) {
  return this.concepts.find(c => c.conceptId === conceptId);
};

// ── Method: update concept mastery score ─────────────────────
userKnowledgeSchema.methods.updateMastery = function (conceptId, masteryScore, irtTheta) {
  const concept = this.concepts.find(c => c.conceptId === conceptId);

  let masteryLevel = 'not_started';
  if (masteryScore >= 0.9) masteryLevel = 'mastered';
  else if (masteryScore >= 0.7) masteryLevel = 'proficient';
  else if (masteryScore >= 0.4) masteryLevel = 'learning';
  else if (masteryScore > 0) masteryLevel = 'introduced';

  if (concept) {
    concept.masteryScore = masteryScore;
    concept.masteryLevel = masteryLevel;
    if (irtTheta !== undefined) concept.irtTheta = irtTheta;
  } else {
    this.concepts.push({
      conceptId,
      masteryScore,
      masteryLevel,
      irtTheta: irtTheta || 0,
    });
  }

  // Recount totals
  this.totalMastered = this.concepts.filter(c => c.masteryLevel === 'mastered').length;
  this.totalProficient = this.concepts.filter(c => c.masteryLevel === 'proficient').length;
  this.totalLearning = this.concepts.filter(c => c.masteryLevel === 'learning').length;

  return masteryLevel;
};

const UserKnowledge = mongoose.model('UserKnowledge', userKnowledgeSchema);
module.exports = UserKnowledge;
