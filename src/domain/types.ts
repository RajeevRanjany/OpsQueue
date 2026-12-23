import type { PRIORITIES, SKILLS, UNASSIGNED_REASONS } from "./constants";

export type Skill = (typeof SKILLS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type UnassignedReason = (typeof UNASSIGNED_REASONS)[number];

export interface PlanningAgent {
  id: string;
  capacity: number;
  skills: readonly Skill[];
}

export interface PlanningRequest {
  id: string;
  priority: Priority;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId: string | null;
}

export interface Assignment {
  requestId: string;
  agentId: string;
}

export interface Unassignment {
  requestId: string;
  reason: UnassignedReason;
}

export interface AssignmentPlan {
  assigned: Assignment[];
  unassigned: Unassignment[];
}

export interface NewRequestInput {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface AgentSummary {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
  assignedEffort: number;
  remainingCapacity: number;
  assignedRequestIds: string[];
}

export interface RequestView {
  id: string;
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
  assignedAgent: { id: string; name: string } | null;
  unassignedReason: UnassignedReason | null;
}

export interface RunSummary {
  assignedCount: number;
  assigned: Assignment[];
  unassignedIds: string[];
  unassigned: Unassignment[];
}

export type FieldErrors = Record<string, string>;

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fields?: FieldErrors;
  };
}
