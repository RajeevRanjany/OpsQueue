import { REQUEST_ID_PREFIX } from "@/domain/constants";
import type { Priority, Skill, UnassignedReason } from "@/domain/types";
import type { Db } from "./db";

const SEEDED_KEY = "seeded";

export interface AgentRecord {
  id: string;
  name: string;
  capacity: number;
  skills: Skill[];
}

export interface RequestRecord {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface NewRequestRecord {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
}

interface AgentRow {
  id: string;
  name: string;
  capacity: number;
}

interface SkillRow {
  agent_id: string;
  skill: Skill;
}

interface RequestRow {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effort_points: number;
  created_at: string;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  unassigned_reason: UnassignedReason | null;
}

export function isSeeded(db: Db): boolean {
  return db.prepare("SELECT 1 FROM meta WHERE key = ?").get(SEEDED_KEY) !== undefined;
}

export function markSeeded(db: Db): void {
  db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)").run(SEEDED_KEY, new Date().toISOString());
}

export function insertAgent(db: Db, agent: AgentRecord): void {
  db.prepare("INSERT INTO agents (id, name, capacity) VALUES (?, ?, ?)").run(agent.id, agent.name, agent.capacity);
  const insertSkill = db.prepare("INSERT INTO agent_skills (agent_id, skill) VALUES (?, ?)");
  for (const skill of agent.skills) {
    insertSkill.run(agent.id, skill);
  }
}

export function listAgents(db: Db): AgentRecord[] {
  const agents = db.prepare("SELECT id, name, capacity FROM agents").all() as AgentRow[];
  const skills = db.prepare("SELECT agent_id, skill FROM agent_skills ORDER BY rowid").all() as SkillRow[];
  return agents.map((agent) => ({
    ...agent,
    skills: skills.filter((row) => row.agent_id === agent.id).map((row) => row.skill),
  }));
}

const SELECT_REQUESTS = `
  SELECT r.id, r.title, r.priority, r.skill, r.effort_points, r.created_at,
         r.assigned_agent_id, a.name AS assigned_agent_name, r.unassigned_reason
  FROM requests r
  LEFT JOIN agents a ON a.id = r.assigned_agent_id`;

function toRequestRecord(row: RequestRow): RequestRecord {
  return {
    id: row.id,
    title: row.title,
    priority: row.priority,
    skill: row.skill,
    effortPoints: row.effort_points,
    createdAt: row.created_at,
    assignedAgentId: row.assigned_agent_id,
    assignedAgentName: row.assigned_agent_name,
    unassignedReason: row.unassigned_reason,
  };
}

export function listRequests(db: Db): RequestRecord[] {
  const rows = db.prepare(SELECT_REQUESTS).all() as RequestRow[];
  return rows.map(toRequestRecord);
}

export function findRequest(db: Db, id: string): RequestRecord | undefined {
  const row = db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`).get(id) as RequestRow | undefined;
  return row && toRequestRecord(row);
}

export function insertRequest(db: Db, request: NewRequestRecord): void {
  db.prepare(
    `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(request.id, request.title, request.priority, request.skill, request.effortPoints, request.createdAt);
}

export function highestRequestNumber(db: Db): number {
  const row = db
    .prepare(
      `SELECT MAX(CAST(SUBSTR(id, ?) AS INTEGER)) AS highest
       FROM requests
       WHERE id GLOB ?`,
    )
    .get(REQUEST_ID_PREFIX.length + 1, `${REQUEST_ID_PREFIX}[0-9]*`) as { highest: number | null };
  return row.highest ?? 0;
}

export function assignRequest(db: Db, requestId: string, agentId: string): number {
  return db
    .prepare(
      `UPDATE requests
       SET assigned_agent_id = ?, unassigned_reason = NULL
       WHERE id = ? AND assigned_agent_id IS NULL`,
    )
    .run(agentId, requestId).changes;
}

export function recordUnassignedReason(db: Db, requestId: string, reason: UnassignedReason): void {
  db.prepare(
    `UPDATE requests
     SET unassigned_reason = ?
     WHERE id = ? AND assigned_agent_id IS NULL`,
  ).run(reason, requestId);
}
