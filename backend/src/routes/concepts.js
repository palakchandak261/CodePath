const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { query } = require('../db/postgres');

// ── GET /api/concepts ──────────────────────────────────────────
// Get all topics with their concepts
router.get('/', async (req, res, next) => {
  try {
    const topics = await query(`
      SELECT t.*, 
        json_agg(
          json_build_object(
            'id', c.id, 'name', c.name, 'slug', c.slug,
            'description', c.description, 'difficulty', c.difficulty,
            'estimatedMinutes', c.estimated_minutes, 'tags', c.tags
          ) ORDER BY c.difficulty
        ) FILTER (WHERE c.id IS NOT NULL) AS concepts
      FROM topics t
      LEFT JOIN concepts c ON c.topic_id = t.id AND c.is_active = true
      GROUP BY t.id
      ORDER BY t.name
    `);
    res.json({ topics: topics.rows });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/concepts/:slug ────────────────────────────────────
router.get('/:slug', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT c.*, t.name AS topic_name, t.slug AS topic_slug,
        (
          SELECT json_agg(json_build_object(
            'id', p.id, 'slug', p.slug, 'name', pc.name
          ))
          FROM prerequisites pr
          JOIN concepts pc ON pc.id = pr.prerequisite_id
          JOIN topics pt ON pt.id = pc.topic_id AS p
          WHERE pr.concept_id = c.id
        ) AS prerequisites,
        (
          SELECT json_agg(json_build_object(
            'id', r.id, 'title', r.title, 'type', r.type,
            'url', r.url, 'durationMinutes', r.duration_minutes
          ))
          FROM resources r
          WHERE r.concept_id = c.id AND r.is_active = true
        ) AS resources
      FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE c.slug = $1 AND c.is_active = true
    `, [req.params.slug]);

    if (!rows[0]) return res.status(404).json({ error: 'Concept not found' });
    res.json({ concept: rows[0] });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/concepts/:slug/problems ──────────────────────────
router.get('/:slug/problems', authenticate, async (req, res, next) => {
  try {
    const { rows: concept } = await query(
      'SELECT id FROM concepts WHERE slug = $1', [req.params.slug]
    );
    if (!concept[0]) return res.status(404).json({ error: 'Concept not found' });

    const { rows } = await query(`
      SELECT id, title, slug, description, difficulty, difficulty_label,
             starter_code, hints, tags, xp_reward, time_limit_ms
      FROM problems
      WHERE concept_id = $1 AND is_active = true
      ORDER BY difficulty
    `, [concept[0].id]);

    res.json({ problems: rows });
  } catch (error) {
    next(error);
  }
});

// ── GET /api/concepts/graph/full ──────────────────────────────
// Returns the full concept graph for D3.js visualization
router.get('/graph/full', async (req, res, next) => {
  try {
    const { rows: nodes } = await query(`
      SELECT c.id, c.name, c.slug, c.difficulty, c.estimated_minutes,
             t.name AS topic, t.color AS topic_color
      FROM concepts c
      JOIN topics t ON t.id = c.topic_id
      WHERE c.is_active = true
    `);

    const { rows: edges } = await query(`
      SELECT p.prerequisite_id AS source, p.concept_id AS target, p.strength
      FROM prerequisites p
      JOIN concepts cs ON cs.id = p.concept_id AND cs.is_active = true
      JOIN concepts cp ON cp.id = p.prerequisite_id AND cp.is_active = true
    `);

    res.json({ nodes, edges });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
