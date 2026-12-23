import { compareIds, planAssignments } from "@/domain/assignment";
import { REQUEST_ID_PREFIX } from "@/domain/constants";
import type { AgentSummary, NewRequestInput, RequestView, RunSummary } from "@/domain/types";
import { getDb } from "./db";
import {
  type RequestRecord,
  assignRequest,
  findRequest,
  highestRequestNumber,
  insertRequest,
  listAgents,
  listRequests,
  recordUnassignedReason,
} from "./repository";

function toRequestView(record: RequestRecord): RequestView {
  return {
    id: record.id,
    title: record.title,
    priority: record.priority,
    skill: record.skill,
    effortPoints: record.effortPoints,
    createdAt: record.createdAt,
    assignedAgent:
      record.assignedAgentId === null ? null : { id: record.assignedAgentId, name: record.assignedAgentName ?? "" },
    unassignedReason: record.unassignedReason,
  };
}

export function getAgentSummaries(): AgentSummary[] {
  const db = getDb();
  return db
    .transaction(() => {
      const requests = listRequests(db);
      return listAgents(db).map((agent) => {
        const assigned = requests
          .filter((request) => request.assignedAgentId === agent.id)
          .sort((left, right) => compareIds(left.id, right.id));
        const assignedEffort = assigned.reduce((sum, request) => sum + request.effortPoints, 0);
        return {
          id: agent.id,
          name: agent.name,
          skills: agent.skills,
          capacity: agent.capacity,
          assignedEffort,
          remainingCapacity: agent.capacity - assignedEffort,
          assignedRequestIds: assigned.map((request) => request.id),
        };
      });
    })()
    .sort((left, right) => compareIds(left.id, right.id));
}

export function getRequestViews(): RequestView[] {
  return listRequests(getDb())
    .sort((left, right) => compareIds(left.id, right.id))
    .map(toRequestView);
}

export function createRequest(input: NewRequestInput, now: Date = new Date()): RequestView {
  const db = getDb();
  return db
    .transaction(() => {
      const id = `${REQUEST_ID_PREFIX}${highestRequestNumber(db) + 1}`;
      insertRequest(db, { id, ...input, createdAt: now.toISOString() });
      const created = findRequest(db, id);
      if (!created) {
        throw new Error(`Request ${id} was not found after insert`);
      }
      return toRequestView(created);
    })
    .immediate();
}

export function runAssignments(): RunSummary {
  const db = getDb();
  return db
    .transaction((): RunSummary => {
      const plan = planAssignments(listAgents(db), listRequests(db));
      for (const { requestId, agentId } of plan.assigned) {
        assignRequest(db, requestId, agentId);
      }
      for (const { requestId, reason } of plan.unassigned) {
        recordUnassignedReason(db, requestId, reason);
      }
      return {
        assignedCount: plan.assigned.length,
        assigned: plan.assigned,
        unassignedIds: plan.unassigned.map((item) => item.requestId),
        unassigned: plan.unassigned,
      };
    })
    .immediate();
}
