CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id TEXT NOT NULL,
  title VARCHAR(180) NOT NULL,
  source_text TEXT NOT NULL,
  mode VARCHAR(16) NOT NULL CHECK (mode IN ('short', 'medium', 'long')),
  summary_text TEXT NOT NULL,
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_summaries_owner_created
  ON summaries (owner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_summaries_owner_mode
  ON summaries (owner_id, mode);
