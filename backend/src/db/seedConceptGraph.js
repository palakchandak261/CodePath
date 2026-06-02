/**
 * Seed the PostgreSQL concept graph with CS curriculum data.
 * Run: node src/db/seedConceptGraph.js
 */

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: process.env.PG_PORT || 5432,
  user: process.env.PG_USER || 'codepath',
  password: process.env.PG_PASSWORD || 'codepath_secret',
  database: process.env.PG_DATABASE || 'codepath_graph',
});

// ── TOPICS ────────────────────────────────────────────────────
const TOPICS = [
  { name: 'Arrays & Strings', slug: 'arrays', icon: '📊', color: '#3B82F6' },
  { name: 'Linked Lists', slug: 'linked-lists', icon: '🔗', color: '#8B5CF6' },
  { name: 'Stacks & Queues', slug: 'stacks-queues', icon: '📚', color: '#EC4899' },
  { name: 'Trees', slug: 'trees', icon: '🌳', color: '#10B981' },
  { name: 'Graphs', slug: 'graphs', icon: '🕸️', color: '#F59E0B' },
  { name: 'Dynamic Programming', slug: 'dynamic-programming', icon: '🧩', color: '#EF4444' },
  { name: 'Sorting & Searching', slug: 'sorting', icon: '🔍', color: '#06B6D4' },
  { name: 'Recursion', slug: 'recursion', icon: '🔄', color: '#84CC16' },
  { name: 'Hashing', slug: 'hashing', icon: '#️⃣', color: '#F97316' },
  { name: 'Greedy Algorithms', slug: 'greedy', icon: '💰', color: '#6366F1' },
];

// ── CONCEPTS ──────────────────────────────────────────────────
const CONCEPTS = [
  // Arrays
  { topic: 'arrays', name: 'Array Basics', slug: 'array-basics', difficulty: 1, irt_difficulty: -2.5, irt_discrimination: 1.5, desc: 'Arrays, indexing, iteration, and basic operations', minutes: 20 },
  { topic: 'arrays', name: 'Two Pointer Technique', slug: 'two-pointer', difficulty: 2, irt_difficulty: -1.0, irt_discrimination: 1.8, desc: 'Using two pointers to solve problems in O(n)', minutes: 40 },
  { topic: 'arrays', name: 'Sliding Window', slug: 'sliding-window', difficulty: 3, irt_difficulty: 0.0, irt_discrimination: 1.6, desc: 'Fixed and variable size sliding window patterns', minutes: 45 },
  { topic: 'arrays', name: 'Prefix Sum', slug: 'prefix-sum', difficulty: 2, irt_difficulty: -0.5, irt_discrimination: 1.4, desc: 'Precomputing cumulative sums for range queries', minutes: 35 },
  { topic: 'arrays', name: 'Kadane\'s Algorithm', slug: 'kadanes-algorithm', difficulty: 3, irt_difficulty: 0.5, irt_discrimination: 1.7, desc: 'Maximum subarray sum in O(n)', minutes: 40 },
  { topic: 'arrays', name: 'String Manipulation', slug: 'string-manipulation', difficulty: 2, irt_difficulty: -0.8, irt_discrimination: 1.3, desc: 'String operations, reversal, palindromes', minutes: 30 },

  // Linked Lists
  { topic: 'linked-lists', name: 'Singly Linked List', slug: 'singly-linked-list', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.6, desc: 'Node structure, insertion, deletion, traversal', minutes: 35 },
  { topic: 'linked-lists', name: 'Doubly Linked List', slug: 'doubly-linked-list', difficulty: 2, irt_difficulty: -1.0, irt_discrimination: 1.4, desc: 'Bidirectional links, operations', minutes: 30 },
  { topic: 'linked-lists', name: 'Fast & Slow Pointers', slug: 'fast-slow-pointers', difficulty: 3, irt_difficulty: 0.0, irt_discrimination: 1.8, desc: 'Floyd\'s cycle detection, finding middle', minutes: 40 },
  { topic: 'linked-lists', name: 'Linked List Reversal', slug: 'list-reversal', difficulty: 2, irt_difficulty: -0.5, irt_discrimination: 1.5, desc: 'Iterative and recursive reversal', minutes: 35 },

  // Stacks & Queues
  { topic: 'stacks-queues', name: 'Stack Operations', slug: 'stack-ops', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.4, desc: 'Push, pop, peek, LIFO principle', minutes: 25 },
  { topic: 'stacks-queues', name: 'Queue Operations', slug: 'queue-ops', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.4, desc: 'Enqueue, dequeue, FIFO principle', minutes: 25 },
  { topic: 'stacks-queues', name: 'Monotonic Stack', slug: 'monotonic-stack', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 2.0, desc: 'Next greater/smaller element patterns', minutes: 50 },
  { topic: 'stacks-queues', name: 'Deque (Double-ended Queue)', slug: 'deque', difficulty: 3, irt_difficulty: 0.3, irt_discrimination: 1.5, desc: 'Sliding window maximum using deque', minutes: 40 },

  // Trees
  { topic: 'trees', name: 'Binary Tree Basics', slug: 'binary-tree-basics', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.5, desc: 'Tree structure, root, leaves, height, depth', minutes: 30 },
  { topic: 'trees', name: 'Tree Traversals', slug: 'tree-traversals', difficulty: 2, irt_difficulty: -1.0, irt_discrimination: 1.7, desc: 'Inorder, preorder, postorder, level-order', minutes: 40 },
  { topic: 'trees', name: 'Binary Search Tree', slug: 'bst', difficulty: 2, irt_difficulty: -0.8, irt_discrimination: 1.6, desc: 'BST property, insert, delete, search', minutes: 45 },
  { topic: 'trees', name: 'BST Deletion', slug: 'bst-deletion', difficulty: 3, irt_difficulty: 0.2, irt_discrimination: 1.8, desc: 'Three cases of BST deletion — leaf, one child, two children', minutes: 40 },
  { topic: 'trees', name: 'AVL Trees', slug: 'avl-trees', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 1.9, desc: 'Self-balancing BST, rotation trigger conditions, LL/LR/RL/RR rotations', minutes: 60 },
  { topic: 'trees', name: 'Heap / Priority Queue', slug: 'heap', difficulty: 3, irt_difficulty: 0.5, irt_discrimination: 1.7, desc: 'Min/max heap, heapify, heap operations', minutes: 50 },
  { topic: 'trees', name: 'Trie (Prefix Tree)', slug: 'trie', difficulty: 3, irt_difficulty: 0.8, irt_discrimination: 1.6, desc: 'Trie insert, search, prefix operations', minutes: 50 },
  { topic: 'trees', name: 'LCA (Lowest Common Ancestor)', slug: 'lca', difficulty: 4, irt_difficulty: 1.2, irt_discrimination: 1.8, desc: 'Finding LCA in binary trees and BSTs', minutes: 45 },

  // Graphs
  { topic: 'graphs', name: 'Graph Representation', slug: 'graph-representation', difficulty: 2, irt_difficulty: -1.0, irt_discrimination: 1.5, desc: 'Adjacency matrix, adjacency list, edge list', minutes: 30 },
  { topic: 'graphs', name: 'BFS', slug: 'bfs', difficulty: 2, irt_difficulty: -0.5, irt_discrimination: 1.8, desc: 'Breadth-first search, level-order traversal, shortest path in unweighted graphs', minutes: 45 },
  { topic: 'graphs', name: 'DFS', slug: 'dfs', difficulty: 2, irt_difficulty: -0.3, irt_discrimination: 1.8, desc: 'Depth-first search, cycle detection, topological sort', minutes: 45 },
  { topic: 'graphs', name: 'Topological Sort', slug: 'topological-sort', difficulty: 3, irt_difficulty: 0.5, irt_discrimination: 1.7, desc: 'Kahn\'s algorithm and DFS-based topological ordering', minutes: 50 },
  { topic: 'graphs', name: 'Dijkstra\'s Algorithm', slug: 'dijkstra', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 2.0, desc: 'Shortest path in weighted graphs, why it fails on negative edges, relaxation step', minutes: 60 },
  { topic: 'graphs', name: 'Bellman-Ford', slug: 'bellman-ford', difficulty: 4, irt_difficulty: 1.2, irt_discrimination: 1.8, desc: 'Handles negative edges, detects negative cycles', minutes: 50 },
  { topic: 'graphs', name: 'Union-Find (DSU)', slug: 'union-find', difficulty: 3, irt_difficulty: 0.8, irt_discrimination: 1.7, desc: 'Disjoint set union, path compression, union by rank', minutes: 50 },
  { topic: 'graphs', name: 'Minimum Spanning Tree', slug: 'mst', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 1.6, desc: 'Kruskal\'s and Prim\'s algorithms', minutes: 55 },

  // Dynamic Programming
  { topic: 'dynamic-programming', name: 'Memoization (Top-Down DP)', slug: 'memoization', difficulty: 3, irt_difficulty: 0.0, irt_discrimination: 1.9, desc: 'Recursion + cache, identifying overlapping subproblems', minutes: 50 },
  { topic: 'dynamic-programming', name: 'Tabulation (Bottom-Up DP)', slug: 'tabulation', difficulty: 3, irt_difficulty: 0.3, irt_discrimination: 1.8, desc: 'Building solutions iteratively, state transitions', minutes: 50 },
  { topic: 'dynamic-programming', name: '1D DP Patterns', slug: 'dp-1d', difficulty: 3, irt_difficulty: 0.2, irt_discrimination: 1.7, desc: 'Fibonacci, climbing stairs, house robber', minutes: 45 },
  { topic: 'dynamic-programming', name: '2D DP Patterns', slug: 'dp-2d', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 1.8, desc: 'Grid DP, edit distance, longest common subsequence', minutes: 60 },
  { topic: 'dynamic-programming', name: 'Knapsack Problem', slug: 'knapsack', difficulty: 4, irt_difficulty: 1.2, irt_discrimination: 1.9, desc: '0/1 knapsack, unbounded knapsack, variations', minutes: 60 },
  { topic: 'dynamic-programming', name: 'Interval DP', slug: 'interval-dp', difficulty: 5, irt_difficulty: 2.0, irt_discrimination: 2.0, desc: 'DP on intervals — matrix chain multiplication, burst balloons', minutes: 70 },

  // Sorting
  { topic: 'sorting', name: 'Bubble/Selection/Insertion Sort', slug: 'basic-sorting', difficulty: 1, irt_difficulty: -2.5, irt_discrimination: 1.3, desc: 'O(n²) sorting algorithms, stability, use cases', minutes: 30 },
  { topic: 'sorting', name: 'Merge Sort', slug: 'merge-sort', difficulty: 2, irt_difficulty: -0.5, irt_discrimination: 1.7, desc: 'Divide and conquer, O(n log n), stable sort', minutes: 40 },
  { topic: 'sorting', name: 'Quick Sort', slug: 'quick-sort', difficulty: 3, irt_difficulty: 0.0, irt_discrimination: 1.8, desc: 'Pivot selection, partition, average O(n log n)', minutes: 45 },
  { topic: 'sorting', name: 'Binary Search', slug: 'binary-search', difficulty: 2, irt_difficulty: -0.8, irt_discrimination: 1.9, desc: 'Binary search on sorted arrays and answer space', minutes: 40 },
  { topic: 'sorting', name: 'Binary Search on Answer', slug: 'binary-search-answer', difficulty: 4, irt_difficulty: 1.0, irt_discrimination: 1.8, desc: 'Using binary search when the answer space is monotonic', minutes: 50 },

  // Recursion
  { topic: 'recursion', name: 'Recursion Basics', slug: 'recursion-basics', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.5, desc: 'Base cases, recursive calls, call stack', minutes: 35 },
  { topic: 'recursion', name: 'Backtracking', slug: 'backtracking', difficulty: 3, irt_difficulty: 0.5, irt_discrimination: 1.9, desc: 'Explore + backtrack pattern, subsets, permutations', minutes: 55 },
  { topic: 'recursion', name: 'Divide & Conquer', slug: 'divide-and-conquer', difficulty: 3, irt_difficulty: 0.3, irt_discrimination: 1.6, desc: 'Splitting problems into subproblems', minutes: 45 },

  // Hashing
  { topic: 'hashing', name: 'Hash Maps & Sets', slug: 'hash-maps', difficulty: 1, irt_difficulty: -2.0, irt_discrimination: 1.4, desc: 'Hash map operations, collision handling, time complexity', minutes: 30 },
  { topic: 'hashing', name: 'Two Sum Pattern', slug: 'two-sum', difficulty: 2, irt_difficulty: -1.5, irt_discrimination: 1.6, desc: 'Using hash maps for complement lookups', minutes: 30 },
  { topic: 'hashing', name: 'Frequency Count Pattern', slug: 'freq-count', difficulty: 2, irt_difficulty: -1.0, irt_discrimination: 1.5, desc: 'Counting occurrences for anagram/grouping problems', minutes: 30 },

  // Greedy
  { topic: 'greedy', name: 'Greedy Fundamentals', slug: 'greedy-basics', difficulty: 2, irt_difficulty: -0.5, irt_discrimination: 1.5, desc: 'Greedy choice property, when greedy works', minutes: 40 },
  { topic: 'greedy', name: 'Interval Scheduling', slug: 'interval-scheduling', difficulty: 3, irt_difficulty: 0.5, irt_discrimination: 1.7, desc: 'Activity selection, interval overlap, merge intervals', minutes: 45 },
];

// ── PREREQUISITES ─────────────────────────────────────────────
const PREREQUISITES = [
  // Arrays prereqs
  ['two-pointer', 'array-basics'],
  ['sliding-window', 'two-pointer'],
  ['prefix-sum', 'array-basics'],
  ['kadanes-algorithm', 'array-basics'],
  ['string-manipulation', 'array-basics'],

  // Linked Lists prereqs
  ['doubly-linked-list', 'singly-linked-list'],
  ['fast-slow-pointers', 'singly-linked-list'],
  ['list-reversal', 'singly-linked-list'],

  // Stacks & Queues prereqs
  ['monotonic-stack', 'stack-ops'],
  ['deque', 'queue-ops'],
  ['deque', 'stack-ops'],

  // Trees prereqs
  ['tree-traversals', 'binary-tree-basics'],
  ['bst', 'binary-tree-basics'],
  ['bst-deletion', 'bst'],
  ['avl-trees', 'bst-deletion'],
  ['heap', 'binary-tree-basics'],
  ['trie', 'binary-tree-basics'],
  ['lca', 'tree-traversals'],
  ['lca', 'bst'],

  // Graphs prereqs
  ['bfs', 'graph-representation'],
  ['dfs', 'graph-representation'],
  ['topological-sort', 'dfs'],
  ['topological-sort', 'bfs'],
  ['dijkstra', 'bfs'],
  ['dijkstra', 'heap'],
  ['bellman-ford', 'graph-representation'],
  ['bellman-ford', 'dijkstra'],
  ['union-find', 'graph-representation'],
  ['mst', 'union-find'],
  ['mst', 'heap'],

  // DP prereqs
  ['memoization', 'recursion-basics'],
  ['tabulation', 'memoization'],
  ['dp-1d', 'memoization'],
  ['dp-2d', 'dp-1d'],
  ['knapsack', 'dp-1d'],
  ['interval-dp', 'dp-2d'],

  // Sorting prereqs
  ['merge-sort', 'recursion-basics'],
  ['merge-sort', 'basic-sorting'],
  ['quick-sort', 'recursion-basics'],
  ['binary-search', 'array-basics'],
  ['binary-search-answer', 'binary-search'],

  // Recursion prereqs
  ['backtracking', 'recursion-basics'],
  ['divide-and-conquer', 'recursion-basics'],
  ['divide-and-conquer', 'merge-sort'],

  // Hashing prereqs
  ['two-sum', 'hash-maps'],
  ['freq-count', 'hash-maps'],

  // Greedy prereqs
  ['interval-scheduling', 'greedy-basics'],
  ['interval-scheduling', 'basic-sorting'],
];

// ── DIAGNOSTIC QUESTIONS ──────────────────────────────────────
const DIAGNOSTIC_QUESTIONS = [
  // Dijkstra
  {
    concept: 'dijkstra',
    text: "Why does Dijkstra's algorithm fail on graphs with negative edge weights?",
    type: 'mcq',
    options: [
      { text: "Because the priority queue can't handle negative numbers", is_correct: false, misconception_tag: 'implementation_confusion' },
      { text: "Because once a node is marked visited, Dijkstra assumes its distance is final — negative edges could allow shorter paths later", is_correct: true, misconception_tag: null },
      { text: "Because negative edges create infinite loops", is_correct: false, misconception_tag: 'negative_cycle_confusion' },
      { text: "It doesn't fail — it just runs slower", is_correct: false, misconception_tag: 'algorithm_correctness_gap' },
    ],
    explanation: "Dijkstra's greedy assumption is that once a node's shortest distance is determined, it's final. Negative edges violate this because a future path through a not-yet-visited node could be shorter. Bellman-Ford handles this by re-relaxing all edges V-1 times.",
    irt_difficulty: 0.8, irt_discrimination: 2.0, irt_guessing: 0.25,
  },
  // AVL Trees
  {
    concept: 'avl-trees',
    text: "In an AVL tree, after inserting a node that creates an LL imbalance, which rotation do you perform?",
    type: 'mcq',
    options: [
      { text: "Left rotation on the imbalanced node", is_correct: false, misconception_tag: 'avl_rotation_direction_confusion' },
      { text: "Right rotation on the imbalanced node", is_correct: true, misconception_tag: null },
      { text: "Left-Right double rotation", is_correct: false, misconception_tag: 'lr_ll_confusion' },
      { text: "Right-Left double rotation", is_correct: false, misconception_tag: 'rl_ll_confusion' },
    ],
    explanation: "LL imbalance (left subtree of left child is heavy) is fixed by a single RIGHT rotation on the imbalanced ancestor. Remember: LL → Right rotation, RR → Left rotation, LR → Left then Right, RL → Right then Left.",
    irt_difficulty: 1.0, irt_discrimination: 1.9, irt_guessing: 0.25,
  },
  // BST
  {
    concept: 'bst',
    text: "What is the time complexity of search in a balanced BST?",
    type: 'mcq',
    options: [
      { text: "O(n)", is_correct: false, misconception_tag: 'complexity_confusion' },
      { text: "O(log n)", is_correct: true, misconception_tag: null },
      { text: "O(1)", is_correct: false, misconception_tag: 'hash_vs_tree_confusion' },
      { text: "O(n log n)", is_correct: false, misconception_tag: 'sort_complexity_confusion' },
    ],
    explanation: "In a balanced BST, each comparison eliminates half the remaining nodes, giving O(log n) search. In the worst case (unbalanced/degenerate tree), it degrades to O(n).",
    irt_difficulty: -0.8, irt_discrimination: 1.6, irt_guessing: 0.25,
  },
  // Two Pointer
  {
    concept: 'two-pointer',
    text: "Which problem type is the two-pointer technique MOST suited for?",
    type: 'mcq',
    options: [
      { text: "Finding pairs in a sorted array that sum to a target", is_correct: true, misconception_tag: null },
      { text: "Finding the maximum element in an array", is_correct: false, misconception_tag: 'technique_mismatch' },
      { text: "Reversing a linked list", is_correct: false, misconception_tag: 'pointer_technique_confusion' },
      { text: "Searching in a 2D matrix", is_correct: false, misconception_tag: 'dimension_confusion' },
    ],
    explanation: "Two pointers work best on sorted arrays where you need O(n) solution for problems that would otherwise be O(n²) — pair sum, three sum, container with most water.",
    irt_difficulty: -1.0, irt_discrimination: 1.8, irt_guessing: 0.25,
  },
  // Dynamic Programming
  {
    concept: 'memoization',
    text: "What problem does memoization solve in recursive algorithms?",
    type: 'mcq',
    options: [
      { text: "Stack overflow from deep recursion", is_correct: false, misconception_tag: 'stack_overflow_confusion' },
      { text: "Recomputing the same subproblems multiple times", is_correct: true, misconception_tag: null },
      { text: "Making code more readable", is_correct: false, misconception_tag: 'readability_confusion' },
      { text: "Reducing space complexity", is_correct: false, misconception_tag: 'space_time_tradeoff_confusion' },
    ],
    explanation: "Memoization caches the result of each unique subproblem. Without it, Fibonacci(40) computes Fibonacci(1) over a billion times. With memoization, each subproblem is solved exactly once — reducing exponential to polynomial time.",
    irt_difficulty: 0.0, irt_discrimination: 1.9, irt_guessing: 0.25,
  },
];

async function seed() {
  console.log('🌱 Seeding concept graph...\n');

  try {
    // Insert topics
    const topicIds = {};
    for (const topic of TOPICS) {
      const { rows } = await pool.query(`
        INSERT INTO topics (name, slug, icon, color)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
      `, [topic.name, topic.slug, topic.icon, topic.color]);
      topicIds[topic.slug] = rows[0].id;
      console.log(`  ✅ Topic: ${topic.name}`);
    }

    // Insert concepts
    const conceptIds = {};
    for (const concept of CONCEPTS) {
      const topicId = topicIds[concept.topic];
      if (!topicId) { console.warn(`  ⚠️  No topic found for: ${concept.topic}`); continue; }

      const { rows } = await pool.query(`
        INSERT INTO concepts (topic_id, name, slug, description, difficulty, irt_difficulty, irt_discrimination, irt_guessing, estimated_minutes)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          irt_difficulty = EXCLUDED.irt_difficulty,
          irt_discrimination = EXCLUDED.irt_discrimination
        RETURNING id
      `, [topicId, concept.name, concept.slug, concept.desc, concept.difficulty,
          concept.irt_difficulty, concept.irt_discrimination || 1.5, concept.irt_guessing || 0.25,
          concept.minutes || 30]);
      conceptIds[concept.slug] = rows[0].id;
    }
    console.log(`\n  ✅ ${CONCEPTS.length} concepts inserted`);

    // Insert prerequisites
    let preqCount = 0;
    for (const [concept, prereq] of PREREQUISITES) {
      const conceptId = conceptIds[concept];
      const prereqId = conceptIds[prereq];
      if (!conceptId || !prereqId) continue;

      await pool.query(`
        INSERT INTO prerequisites (concept_id, prerequisite_id)
        VALUES ($1, $2) ON CONFLICT DO NOTHING
      `, [conceptId, prereqId]);
      preqCount++;
    }
    console.log(`  ✅ ${preqCount} prerequisite edges inserted`);

    // Insert diagnostic questions
    let qCount = 0;
    for (const q of DIAGNOSTIC_QUESTIONS) {
      const conceptId = conceptIds[q.concept];
      if (!conceptId) continue;

      await pool.query(`
        INSERT INTO diagnostic_questions
          (concept_id, question_text, question_type, options, explanation, irt_difficulty, irt_discrimination, irt_guessing)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT DO NOTHING
      `, [conceptId, q.text, q.type, JSON.stringify(q.options), q.explanation,
          q.irt_difficulty, q.irt_discrimination, q.irt_guessing]);
      qCount++;
    }
    console.log(`  ✅ ${qCount} diagnostic questions inserted`);

    console.log('\n🎉 Concept graph seeded successfully!\n');
  } catch (err) {
    console.error('❌ Seed error:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
