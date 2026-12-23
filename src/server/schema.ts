export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity >= 0)
);

CREATE TABLE IF NOT EXISTS agent_skills (
  agent_id TEXT NOT NULL REFERENCES agents(id),
  skill TEXT NOT NULL,
  PRIMARY KEY (agent_id, skill)
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
  skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
  effort_points INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  assigned_agent_id TEXT NULL REFERENCES agents(id),
  unassigned_reason TEXT NULL CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity')),
  CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
);

CREATE INDEX IF NOT EXISTS requests_assigned_agent_id ON requests(assigned_agent_id);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
