-- ============================================================
-- CodePath Concept Graph Database Schema
-- PostgreSQL — handles concept nodes + prerequisite edges
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for fuzzy text search

-- ============================================================
-- TOPICS (high-level categories)
-- ============================================================
CREATE TABLE IF NOT EXISTS topics (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(100) UNIQUE NOT NULL,
  slug        VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  icon        VARCHAR(50),
  color       VARCHAR(20),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CONCEPTS (nodes in the knowledge graph)
-- ============================================================
CREATE TABLE IF NOT EXISTS concepts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id        UUID REFERENCES topics(id) ON DELETE CASCADE,
  name            VARCHAR(200) NOT NULL,
  slug            VARCHAR(200) UNIQUE NOT NULL,
  description     TEXT NOT NULL,
  difficulty      SMALLINT CHECK (difficulty BETWEEN 1 AND 5),
  -- IRT parameters (Item Response Theory)
  irt_difficulty  FLOAT DEFAULT 0.0,   -- b parameter (-3 to 3)
  irt_discrimination FLOAT DEFAULT 1.0, -- a parameter (0 to 3)
  irt_guessing    FLOAT DEFAULT 0.25,  -- c parameter (0 to 0.35)
  -- Spaced repetition defaults
  initial_interval INTEGER DEFAULT 1,  -- days
  -- Metadata
  tags            TEXT[] DEFAULT '{}',
  estimated_minutes INTEGER DEFAULT 30,
  is_active       BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_concepts_topic ON concepts(topic_id);
CREATE INDEX IF NOT EXISTS idx_concepts_difficulty ON concepts(difficulty);
CREATE INDEX IF NOT EXISTS idx_concepts_slug ON concepts(slug);
CREATE INDEX IF NOT EXISTS idx_concepts_tags ON concepts USING gin(tags);
CREATE INDEX IF NOT EXISTS idx_concepts_name_trgm ON concepts USING gin(name gin_trgm_ops);

-- ============================================================
-- PREREQUISITE EDGES (directed graph: A must be learned before B)
-- ============================================================
CREATE TABLE IF NOT EXISTS prerequisites (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concept_id      UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  prerequisite_id UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  strength        FLOAT DEFAULT 1.0 CHECK (strength BETWEEN 0 AND 1), -- how critical is this prereq
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(concept_id, prerequisite_id),
  CHECK (concept_id != prerequisite_id) -- no self-loops
);

CREATE INDEX IF NOT EXISTS idx_prereqs_concept ON prerequisites(concept_id);
CREATE INDEX IF NOT EXISTS idx_prereqs_prereq ON prerequisites(prerequisite_id);

-- ============================================================
-- DIAGNOSTIC QUESTIONS (for Knowledge DNA Mapper)
-- ============================================================
CREATE TABLE IF NOT EXISTS diagnostic_questions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concept_id      UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  question_text   TEXT NOT NULL,
  question_type   VARCHAR(20) DEFAULT 'mcq' CHECK (question_type IN ('mcq','code','true_false','short_answer')),
  options         JSONB,         -- for MCQ: [{text, is_correct, misconception_tag}]
  correct_answer  TEXT,
  explanation     TEXT NOT NULL,
  misconceptions  JSONB DEFAULT '[]', -- [{tag, description, follow_up_question_id}]
  -- IRT parameters (per-question)
  irt_difficulty  FLOAT DEFAULT 0.0,
  irt_discrimination FLOAT DEFAULT 1.0,
  irt_guessing    FLOAT DEFAULT 0.25,
  -- Metadata
  times_answered  INTEGER DEFAULT 0,
  times_correct   INTEGER DEFAULT 0,
  is_active       BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diag_q_concept ON diagnostic_questions(concept_id);

-- ============================================================
-- LEARNING RESOURCES (attached to concepts)
-- ============================================================
CREATE TABLE IF NOT EXISTS resources (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concept_id      UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  title           VARCHAR(300) NOT NULL,
  type            VARCHAR(20) CHECK (type IN ('article','video','problem','visualization','exercise')),
  url             TEXT,
  content         TEXT,          -- for inline content
  duration_minutes INTEGER,
  difficulty      SMALLINT CHECK (difficulty BETWEEN 1 AND 5),
  is_active       BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resources_concept ON resources(concept_id);

-- ============================================================
-- PRACTICE PROBLEMS (for code challenges)
-- ============================================================
CREATE TABLE IF NOT EXISTS problems (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  concept_id      UUID NOT NULL REFERENCES concepts(id) ON DELETE CASCADE,
  title           VARCHAR(300) NOT NULL,
  slug            VARCHAR(300) UNIQUE NOT NULL,
  description     TEXT NOT NULL,
  difficulty      SMALLINT CHECK (difficulty BETWEEN 1 AND 5),
  difficulty_label VARCHAR(10) CHECK (difficulty_label IN ('Easy','Medium','Hard')),
  starter_code    JSONB DEFAULT '{}',   -- {python: '', javascript: '', java: ''}
  solution_code   JSONB DEFAULT '{}',
  test_cases      JSONB DEFAULT '[]',   -- [{input, expected_output, is_hidden}]
  hints           JSONB DEFAULT '[]',   -- [{order, text, penalty_xp}]
  tags            TEXT[] DEFAULT '{}',
  xp_reward       INTEGER DEFAULT 50,
  time_limit_ms   INTEGER DEFAULT 5000,
  memory_limit_mb INTEGER DEFAULT 128,
  is_active       BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_problems_concept ON problems(concept_id);
CREATE INDEX IF NOT EXISTS idx_problems_difficulty ON problems(difficulty);
CREATE INDEX IF NOT EXISTS idx_problems_slug ON problems(slug);

-- ============================================================
-- Trigger: update updated_at on concepts
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_concepts_updated_at ON concepts;
CREATE TRIGGER trg_concepts_updated_at
  BEFORE UPDATE ON concepts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
