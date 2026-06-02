/**
 * Item Response Theory (IRT) Engine
 * Implements the 3-Parameter Logistic (3PL) model
 *
 * Model: P(theta) = c + (1-c) * 1 / (1 + exp(-a*(theta - b)))
 *
 * Parameters:
 *   theta : person ability (-3 to 3)
 *   a     : discrimination (how well the item differentiates ability levels, 0-3)
 *   b     : difficulty (-3 to 3, matching theta scale)
 *   c     : pseudo-guessing (lower asymptote, 0-0.35)
 */

const THETA_MIN = -3;
const THETA_MAX = 3;
const THETA_PRECISION = 0.001;

/**
 * 3PL probability of correct response
 */
function probability(theta, a, b, c) {
  return c + (1 - c) / (1 + Math.exp(-a * (theta - b)));
}

/**
 * Information function — how much info an item gives at ability level theta
 */
function itemInformation(theta, a, b, c) {
  const p = probability(theta, a, b, c);
  const q = 1 - p;
  const pStar = (p - c) / (1 - c);  // p* (proportion of "lucky guesses" removed)
  return (a * a * q * pStar * pStar) / p;
}

/**
 * Fisher Information — sum across all administered items
 */
function testInformation(theta, items) {
  return items.reduce((sum, item) => {
    return sum + itemInformation(theta, item.a, item.b, item.c);
  }, 0);
}

/**
 * Standard Error of measurement
 * SE(theta) = 1 / sqrt(I(theta))
 */
function standardError(theta, items) {
  const info = testInformation(theta, items);
  return info > 0 ? 1 / Math.sqrt(info) : 999;
}

/**
 * Maximum Likelihood Estimation (MLE) of theta
 * Uses Newton-Raphson iteration
 *
 * @param {Array} responses - [{a, b, c, correct: bool}]
 * @param {number} initialTheta - starting estimate
 * @returns {number} estimated theta
 */
function estimateTheta(responses, initialTheta = 0) {
  if (responses.length === 0) return initialTheta;

  // Check for all-correct or all-incorrect (MLE undefined at extremes)
  const allCorrect = responses.every(r => r.correct);
  const allWrong = responses.every(r => !r.correct);
  if (allCorrect) return Math.min(initialTheta + 1, THETA_MAX);
  if (allWrong) return Math.max(initialTheta - 1, THETA_MIN);

  let theta = initialTheta;
  const maxIterations = 50;
  const tolerance = 0.001;

  for (let iter = 0; iter < maxIterations; iter++) {
    let gradient = 0;   // First derivative of log-likelihood
    let hessian = 0;    // Second derivative (negative of Fisher info)

    for (const r of responses) {
      const { a, b, c } = r;
      const p = probability(theta, a, b, c);
      const q = 1 - p;
      const pStar = (p - c) / (1 - c);

      const dP = a * pStar * q;  // dp/dtheta
      if (Math.abs(p) < 1e-9 || Math.abs(q) < 1e-9) continue;

      const observed = r.correct ? 1 : 0;
      gradient += dP * (observed - p) / (p * q);
      hessian -= (dP * dP) / (p * q);
    }

    if (Math.abs(hessian) < 1e-9) break;

    const delta = -gradient / hessian;
    theta += delta;
    theta = Math.max(THETA_MIN, Math.min(THETA_MAX, theta));

    if (Math.abs(delta) < tolerance) break;
  }

  return theta;
}

/**
 * Select the next best item (Maximum Information selection)
 * Picks the item with maximum information at current theta estimate,
 * avoiding items already administered.
 *
 * @param {number} theta - current ability estimate
 * @param {Array} availableItems - [{id, a, b, c, conceptId}]
 * @param {Set} usedIds - already-used question IDs
 * @param {Set} usedConceptIds - avoid over-testing same concept
 * @returns {Object} best next item
 */
function selectNextItem(theta, availableItems, usedIds = new Set(), usedConceptIds = new Set()) {
  let bestItem = null;
  let bestInfo = -Infinity;

  for (const item of availableItems) {
    if (usedIds.has(item.id)) continue;

    // Allow re-testing a concept only if we haven't gotten a clear signal
    // (i.e., limit to 2 questions per concept per diagnostic)
    const conceptCount = [...usedIds].filter(id => {
      const i = availableItems.find(ai => ai.id === id);
      return i && i.conceptId === item.conceptId;
    }).length;
    if (conceptCount >= 2) continue;

    const info = itemInformation(theta, item.a, item.b, item.c);
    if (info > bestInfo) {
      bestInfo = info;
      bestItem = item;
    }
  }

  return bestItem;
}

/**
 * Should we stop testing?
 * Stop when SE < target or max questions reached
 */
function shouldStop(theta, administeredItems, maxQuestions, targetSE = 0.3) {
  if (administeredItems.length >= maxQuestions) return { stop: true, reason: 'max_questions' };
  const se = standardError(theta, administeredItems);
  if (se < targetSE) return { stop: true, reason: 'converged', se };
  return { stop: false, se };
}

/**
 * Convert theta to mastery score (0 to 1)
 */
function thetaToMastery(theta) {
  // Sigmoid transform: maps [-3, 3] to [0.05, 0.95] approximately
  return 1 / (1 + Math.exp(-theta));
}

/**
 * Convert theta to mastery level label
 */
function thetaToLevel(theta) {
  if (theta >= 1.5) return 'mastered';
  if (theta >= 0.5) return 'proficient';
  if (theta >= -0.5) return 'learning';
  if (theta >= -1.5) return 'introduced';
  return 'not_started';
}

module.exports = {
  probability,
  itemInformation,
  testInformation,
  standardError,
  estimateTheta,
  selectNextItem,
  shouldStop,
  thetaToMastery,
  thetaToLevel,
};
