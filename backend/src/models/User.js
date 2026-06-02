const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name too long'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false, // Never returned in queries by default
  },
  avatar: { type: String, default: null },
  role: {
    type: String,
    enum: ['student', 'mentor', 'admin'],
    default: 'student',
  },

  // Onboarding state
  onboardingComplete: { type: Boolean, default: false },
  goal: {
    type: String,
    enum: ['placement', 'competitive', 'learning', 'interview_prep'],
    default: 'placement',
  },
  targetCompany: { type: String, default: null },
  targetDate: { type: Date, default: null },
  experienceLevel: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner',
  },

  // XP and gamification
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  streak: { type: Number, default: 0 },
  lastActiveDate: { type: Date, default: null },
  longestStreak: { type: Number, default: 0 },

  // Badges earned
  badges: [{
    id: String,
    name: String,
    description: String,
    icon: String,
    earnedAt: { type: Date, default: Date.now },
  }],

  // Diagnostic state
  diagnosticCompleted: { type: Boolean, default: false },
  diagnosticCompletedAt: { type: Date, default: null },
  knowledgeDNAVersion: { type: Number, default: 0 },

}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// ── Virtual: computed level from XP ──────────────────────────
userSchema.virtual('computedLevel').get(function () {
  // Level = floor(sqrt(xp / 100)) + 1
  return Math.floor(Math.sqrt(this.xp / 100)) + 1;
});

// ── Pre-save: hash password ───────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// ── Method: compare password ──────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// ── Method: update streak ─────────────────────────────────────
userSchema.methods.updateStreak = function () {
  const now = new Date();
  const lastActive = this.lastActiveDate;

  if (!lastActive) {
    this.streak = 1;
  } else {
    const diffDays = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) {
      // Same day — no change
    } else if (diffDays === 1) {
      this.streak += 1;
    } else {
      this.streak = 1; // Streak broken
    }
  }

  this.longestStreak = Math.max(this.streak, this.longestStreak);
  this.lastActiveDate = now;
};

// ── Method: add XP ────────────────────────────────────────────
userSchema.methods.addXP = function (amount) {
  this.xp += amount;
  this.level = Math.floor(Math.sqrt(this.xp / 100)) + 1;
  return this.xp;
};

// ── Index ─────────────────────────────────────────────────────
userSchema.index({ email: 1 });
userSchema.index({ xp: -1 }); // For leaderboard

const User = mongoose.model('User', userSchema);
module.exports = User;
