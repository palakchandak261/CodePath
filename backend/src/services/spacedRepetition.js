/**
 * SM-2 Spaced Repetition Algorithm
 *
 * Original SuperMemo SM-2 algorithm with CodePath enhancements:
 * - Quality scale: 0-5 (0=blackout, 5=perfect)
 * - Quality considers BOTH correctness AND response time
 * - Generates dynamic problem variants instead of static cards
 *
 * SM-2 Formula:
 *   EF' = EF + (0.1 - (5-q) * (0.08 + (5-q) * 0.02))
 *   
 *   Intervals:
 *   - rep 1: 1 day
 *   - rep 2: 6 days
 *   - rep n+1: interval(n) * EF
 *
 * EF = Easiness Factor (min 1.3, starts at 2.5)
 */

const { getRedis } = require('../db/redis');

const MIN_EF = 1.3;
const INITIAL_EF = 2.5;
const REDIS_QUEUE_KEY = 'sr:due:';
const REDIS_SCHEDULE_KEY = 'sr:schedule:';

/**
 * Calculate quality score from performance
 * 
 * @param {boolean} correct - Was the answer correct?
 * @param {number} timeSpentSeconds - How long did it take?
 * @param {number} expectedTimeSeconds - Expected time for this difficulty
 * @param {boolean} usedHint - Did they use a hint?
 * @returns {number} quality 0-5
 */
function calculateQuality(correct, timeSpentSeconds, expectedTimeSeconds = 60, usedHint = false) {
  if (!correct) {
    // Wrong answers
    if (timeSpentSeconds < 5) return 0;  // Immediate wrong — blackout
    return 1;                              // Thought about it but still wrong
  }

  // Correct answer — grade by speed and hints
  let quality = 5;

  if (usedHint) quality -= 1;

  const timeRatio = timeSpentSeconds / expectedTimeSeconds;
  if (timeRatio > 3.0) quality -= 2;      // Very slow — barely remembered
  else if (timeRatio > 2.0) quality -= 1; // Slow — needed to think hard
  else if (timeRatio > 1.5) quality -= 0; // Slightly slow — fine

  return Math.max(0, Math.min(5, quality));
}

/**
 * Update SM-2 state after a review
 *
 * @param {Object} current - {easeFactor, interval, repetitions}
 * @param {number} quality - 0 to 5
 * @returns {Object} new state {easeFactor, interval, repetitions, nextReviewDate}
 */
function updateSM2(current, quality) {
  let { easeFactor = INITIAL_EF, interval = 1, repetitions = 0 } = current;

  if (quality >= 3) {
    // Successful recall
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  } else {
    // Failed recall — reset
    repetitions = 0;
    interval = 1;
  }

  // Update easiness factor
  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Math.max(MIN_EF, easeFactor);

  // Calculate next review date
  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  return {
    easeFactor: Math.round(easeFactor * 1000) / 1000,
    interval,
    repetitions,
    nextReviewDate,
    lastReviewDate: new Date(),
    lastQuality: quality,
  };
}

/**
 * Schedule a review in Redis (sorted set, score = review timestamp)
 */
async function scheduleReview(userId, conceptId, nextReviewDate) {
  try {
    const redis = getRedis();
    const timestamp = nextReviewDate.getTime();
    await redis.zadd(`${REDIS_QUEUE_KEY}${userId}`, timestamp, conceptId);
  } catch (err) {
    console.error('Redis schedule error:', err);
  }
}

/**
 * Get all due reviews for a user
 */
async function getDueReviews(userId, limit = 20) {
  try {
    const redis = getRedis();
    const now = Date.now();

    // Get concepts due up to now
    const dueConceptIds = await redis.zrangebyscore(
      `${REDIS_QUEUE_KEY}${userId}`,
      0,
      now,
      'LIMIT', 0, limit
    );

    return dueConceptIds;
  } catch (err) {
    console.error('Redis getDue error:', err);
    return [];
  }
}

/**
 * Remove a reviewed concept from the queue
 */
async function removeFromQueue(userId, conceptId) {
  try {
    const redis = getRedis();
    await redis.zrem(`${REDIS_QUEUE_KEY}${userId}`, conceptId);
  } catch (err) {
    console.error('Redis remove error:', err);
  }
}

/**
 * Get count of due reviews (for notification badge)
 */
async function getDueCount(userId) {
  try {
    const redis = getRedis();
    return await redis.zcount(`${REDIS_QUEUE_KEY}${userId}`, 0, Date.now());
  } catch {
    return 0;
  }
}

/**
 * Seed initial review schedule for a user's roadmap concepts
 */
async function seedInitialSchedule(userId, conceptIds) {
  const redis = getRedis();
  const now = Date.now();

  const pipeline = redis.pipeline();
  for (let i = 0; i < conceptIds.length; i++) {
    // Stagger initial reviews over the next 7 days
    const daysDelay = Math.floor(i / 3);  // 3 concepts per day initially
    const reviewTime = now + (daysDelay * 24 * 60 * 60 * 1000);
    pipeline.zadd(`${REDIS_QUEUE_KEY}${userId}`, reviewTime, conceptIds[i]);
  }
  await pipeline.exec();
}

module.exports = {
  calculateQuality,
  updateSM2,
  scheduleReview,
  getDueReviews,
  removeFromQueue,
  getDueCount,
  seedInitialSchedule,
  INITIAL_EF,
};
