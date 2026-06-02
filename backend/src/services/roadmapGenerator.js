/**
 * Roadmap Generator Service
 * Uses topological sort on the concept prerequisite graph
 * to generate a personalized, prerequisite-ordered learning path.
 *
 * Algorithm:
 * 1. Get user's weak concepts (gaps) from UserKnowledge
 * 2. For each gap, recursively find all prerequisite concepts the user hasn't mastered
 * 3. Build a dependency-ordered list using Kahn's topological sort
 * 4. Assign concepts to weeks based on estimated time
 * 5. Return ordered learning path
 */

const { query } = require('../db/postgres');

const MINUTES_PER_WEEK = 300; // ~1 hour/day, 5 days
const WEEKS_PER_GOAL = {
  placement: 12,
  interview_prep: 8,
  competitive: 16,
  learning: 20,
};

/**
 * Get all prerequisite concepts recursively (BFS)
 * Returns a map: conceptId -> [prerequisite conceptIds]
 */
async function buildPrerequisiteGraph(conceptIds) {
  const graph = {};      // conceptId -> Set of prerequisite IDs
  const visited = new Set();
  const queue = [...conceptIds];

  while (queue.length > 0) {
    const batch = queue.splice(0, 50);
    const newIds = batch.filter(id => !visited.has(id));
    if (newIds.length === 0) continue;

    newIds.forEach(id => visited.add(id));

    const { rows } = await query(`
      SELECT p.concept_id, p.prerequisite_id, p.strength,
             c.id, c.name, c.slug, c.difficulty, c.estimated_minutes,
             t.name AS topic_name, t.id AS topic_id
      FROM prerequisites p
      JOIN concepts c ON c.id = p.prerequisite_id
      JOIN topics t ON t.id = c.topic_id
      WHERE p.concept_id = ANY($1::uuid[])
    `, [newIds]);

    for (const id of newIds) {
      if (!graph[id]) graph[id] = [];
    }

    for (const row of rows) {
      if (!graph[row.concept_id]) graph[row.concept_id] = [];
      graph[row.concept_id].push(row.prerequisite_id);

      // Recurse into prerequisites
      if (!visited.has(row.prerequisite_id)) {
        queue.push(row.prerequisite_id);
      }
    }
  }

  return graph;
}

/**
 * Kahn's Algorithm — Topological Sort
 * Returns concepts in learning order (prerequisites before dependents)
 *
 * @param {Object} graph - {conceptId: [prerequisiteIds]}
 * @returns {Array} - ordered conceptIds
 */
function topologicalSort(graph) {
  const inDegree = {};  // How many prerequisites each concept still has
  const allNodes = new Set();

  // Initialize
  for (const [node, prereqs] of Object.entries(graph)) {
    allNodes.add(node);
    if (!inDegree[node]) inDegree[node] = 0;
    for (const prereq of prereqs) {
      allNodes.add(prereq);
      inDegree[node] = (inDegree[node] || 0);
    }
  }

  // Count in-degrees
  for (const [node, prereqs] of Object.entries(graph)) {
    for (const prereq of prereqs) {
      // Each prereq adds to our in-degree (things WE depend on)
    }
    inDegree[node] = prereqs.length;
  }

  // Start with nodes that have no prerequisites
  const queue = [];
  for (const node of allNodes) {
    if ((inDegree[node] || 0) === 0) {
      queue.push(node);
    }
  }

  const result = [];
  const processed = new Set();

  while (queue.length > 0) {
    const node = queue.shift();
    if (processed.has(node)) continue;
    processed.add(node);
    result.push(node);

    // Find concepts that depend on this node and reduce their in-degree
    for (const [dependent, prereqs] of Object.entries(graph)) {
      if (processed.has(dependent)) continue;
      if (prereqs.includes(node)) {
        inDegree[dependent] = (inDegree[dependent] || 0) - 1;
        if (inDegree[dependent] <= 0) {
          queue.push(dependent);
        }
      }
    }
  }

  // Add any remaining nodes (in case of cycles — shouldn't happen in well-formed graph)
  for (const node of allNodes) {
    if (!processed.has(node)) result.push(node);
  }

  return result;
}

/**
 * Main roadmap generation function
 *
 * @param {string} userId - MongoDB user ID
 * @param {Object} userKnowledge - UserKnowledge document
 * @param {Object} options - {goal, durationWeeks}
 * @returns {Array} roadmap nodes
 */
async function generateRoadmap(userId, userKnowledge, options = {}) {
  const { goal = 'placement', durationWeeks = 10 } = options;

  // Step 1: Identify gap concepts (mastery < 0.5 or not assessed)
  const gapConceptIds = userKnowledge.concepts
    .filter(c => c.masteryScore < 0.5)
    .map(c => c.conceptId);

  // Step 2: Get all concepts for the goal track if no gaps identified yet
  let targetConceptIds = [...gapConceptIds];

  if (targetConceptIds.length === 0) {
    // No diagnostic done — use full curriculum for goal
    const goalTopics = getGoalTopics(goal);
    const { rows } = await query(`
      SELECT c.id FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE t.slug = ANY($1::text[]) AND c.is_active = true
      ORDER BY c.difficulty
    `, [goalTopics]);
    targetConceptIds = rows.map(r => r.id);
  }

  if (targetConceptIds.length === 0) {
    return [];
  }

  // Step 3: Build prerequisite graph
  const graph = await buildPrerequisiteGraph(targetConceptIds);

  // Add target concepts to graph if not already there
  for (const id of targetConceptIds) {
    if (!graph[id]) graph[id] = [];
  }

  // Step 4: Topological sort
  const orderedIds = topologicalSort(graph);

  // Step 5: Get full concept details
  const { rows: conceptDetails } = await query(`
    SELECT c.id, c.name, c.slug, c.difficulty, c.estimated_minutes,
           t.name AS topic_name, t.id AS topic_id
    FROM concepts c
    JOIN topics t ON t.id = c.topic_id
    WHERE c.id = ANY($1::uuid[]) AND c.is_active = true
  `, [orderedIds]);

  const detailMap = {};
  for (const c of conceptDetails) detailMap[c.id] = c;

  // Step 6: Filter out already-mastered concepts
  const masteredIds = new Set(
    userKnowledge.concepts
      .filter(c => c.masteryScore >= 0.85)
      .map(c => c.conceptId)
  );

  const filteredIds = orderedIds.filter(id => !masteredIds.has(id) && detailMap[id]);

  // Step 7: Assign to weeks
  const nodes = [];
  let currentWeek = 1;
  let weekMinutes = 0;
  let order = 0;

  const gapSet = new Set(gapConceptIds);

  for (const conceptId of filteredIds) {
    const detail = detailMap[conceptId];
    if (!detail) continue;

    const estMinutes = parseInt(detail.estimated_minutes) || 30;
    if (weekMinutes + estMinutes > MINUTES_PER_WEEK && order > 0) {
      currentWeek += 1;
      weekMinutes = 0;
    }

    if (currentWeek > durationWeeks) break;

    const masteryInfo = userKnowledge.concepts.find(c => c.conceptId === conceptId);

    nodes.push({
      conceptId,
      conceptSlug: detail.slug,
      conceptName: detail.name,
      topicName: detail.topic_name,
      order: order++,
      week: currentWeek,
      estimatedMinutes: estMinutes,
      status: order === 1 ? 'available' : 'locked',
      isGapConcept: gapSet.has(conceptId),
      masteryAtAdd: masteryInfo?.masteryScore || 0,
      xpReward: 50 + (detail.difficulty * 10),
    });

    weekMinutes += estMinutes;
  }

  // First node is always available
  if (nodes.length > 0) nodes[0].status = 'available';

  return nodes;
}

/**
 * Topics to cover for each goal
 */
function getGoalTopics(goal) {
  const tracks = {
    placement: [
      'arrays', 'strings', 'linked-lists', 'stacks-queues',
      'trees', 'graphs', 'dynamic-programming', 'sorting',
      'searching', 'recursion', 'hashing', 'greedy'
    ],
    interview_prep: [
      'arrays', 'strings', 'trees', 'graphs',
      'dynamic-programming', 'system-design', 'recursion', 'hashing'
    ],
    competitive: [
      'mathematics', 'number-theory', 'graphs', 'dynamic-programming',
      'segment-trees', 'advanced-graphs', 'string-algorithms', 'geometry'
    ],
    learning: [
      'programming-fundamentals', 'arrays', 'strings', 'linked-lists',
      'trees', 'sorting', 'recursion', 'hashing'
    ],
  };
  return tracks[goal] || tracks.placement;
}

module.exports = { generateRoadmap, topologicalSort, buildPrerequisiteGraph };
