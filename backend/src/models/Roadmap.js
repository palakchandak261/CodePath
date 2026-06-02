const mongoose = require('mongoose');

const roadmapNodeSchema = new mongoose.Schema({
  conceptId: { type: String, required: true },
  conceptSlug: { type: String, required: true },
  conceptName: { type: String, required: true },
  topicName: { type: String },
  order: { type: Number, required: true },       // Position in the path
  week: { type: Number, required: true },        // Which week this falls in
  estimatedMinutes: { type: Number, default: 30 },
  status: {
    type: String,
    enum: ['locked', 'available', 'in_progress', 'completed', 'skipped'],
    default: 'locked',
  },
  isGapConcept: { type: Boolean, default: false }, // Is this a diagnosed gap?
  masteryAtAdd: { type: Number, default: 0 },       // Mastery when added to roadmap
  completedAt: { type: Date, default: null },
  xpReward: { type: Number, default: 50 },
}, { _id: false });

const roadmapSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  // Goal configuration
  goal: {
    type: String,
    enum: ['placement', 'competitive', 'learning', 'interview_prep'],
    required: true,
  },
  targetDate: { type: Date, default: null },
  durationWeeks: { type: Number, default: 10 },

  // The ordered list of concepts to learn
  nodes: [roadmapNodeSchema],

  // Stats
  totalConcepts: { type: Number, default: 0 },
  completedConcepts: { type: Number, default: 0 },
  progressPercent: { type: Number, default: 0 },

  // Current position
  currentNodeIndex: { type: Number, default: 0 },

  // Roadmap version (increments when re-generated)
  version: { type: Number, default: 1 },
  generatedAt: { type: Date, default: Date.now },
  lastUpdatedAt: { type: Date, default: Date.now },

  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});

roadmapSchema.index({ userId: 1, isActive: 1 });

// ── Method: get next available concept ───────────────────────
roadmapSchema.methods.getNextConcept = function () {
  return this.nodes.find(n => n.status === 'available');
};

// ── Method: mark concept complete ────────────────────────────
roadmapSchema.methods.markComplete = function (conceptId) {
  const node = this.nodes.find(n => n.conceptId === conceptId);
  if (node) {
    node.status = 'completed';
    node.completedAt = new Date();
    this.completedConcepts += 1;
    this.progressPercent = Math.round((this.completedConcepts / this.totalConcepts) * 100);
    this.lastUpdatedAt = new Date();

    // Unlock next concept
    const nextNode = this.nodes[this.nodes.indexOf(node) + 1];
    if (nextNode && nextNode.status === 'locked') {
      nextNode.status = 'available';
    }
  }
  return node;
};

const Roadmap = mongoose.model('Roadmap', roadmapSchema);
module.exports = Roadmap;
