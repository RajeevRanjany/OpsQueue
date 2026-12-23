import type {
  AssignmentPlan,
  PlanningAgent,
  PlanningRequest,
  UnassignedReason,
} from "./types";

export function compareIds(left: string, right: string): number {
  return left.localeCompare(right, "en", { numeric: true });
}

export function compareRequestsForAssignment(left: PlanningRequest, right: PlanningRequest): number {
  if (left.priority !== right.priority) {
    return left.priority - right.priority;
  }
  if (left.createdAt !== right.createdAt) {
    return left.createdAt < right.createdAt ? -1 : 1;
  }
  return compareIds(left.id, right.id);
}

function usedEffortByAgent(requests: readonly PlanningRequest[]): Map<string, number> {
  const used = new Map<string, number>();
  for (const request of requests) {
    if (request.assignedAgentId !== null) {
      used.set(request.assignedAgentId, (used.get(request.assignedAgentId) ?? 0) + request.effortPoints);
    }
  }
  return used;
}

type AgentChoice = { agentId: string } | { reason: UnassignedReason };

function chooseAgent(
  request: PlanningRequest,
  agents: readonly PlanningAgent[],
  remaining: ReadonlyMap<string, number>,
): AgentChoice {
  const skilled = agents.filter((agent) => agent.skills.includes(request.skill));
  if (skilled.length === 0) {
    return { reason: "no_matching_skill" };
  }

  const eligible = skilled.filter((agent) => (remaining.get(agent.id) ?? 0) >= request.effortPoints);
  if (eligible.length === 0) {
    return { reason: "no_capacity" };
  }

  const best = eligible.reduce((current, candidate) => {
    const currentLeft = remaining.get(current.id) ?? 0;
    const candidateLeft = remaining.get(candidate.id) ?? 0;
    if (candidateLeft !== currentLeft) {
      return candidateLeft > currentLeft ? candidate : current;
    }
    return compareIds(candidate.id, current.id) < 0 ? candidate : current;
  });
  return { agentId: best.id };
}

export function planAssignments(
  agents: readonly PlanningAgent[],
  requests: readonly PlanningRequest[],
): AssignmentPlan {
  const used = usedEffortByAgent(requests);
  const remaining = new Map(agents.map((agent) => [agent.id, agent.capacity - (used.get(agent.id) ?? 0)]));

  const queue = requests
    .filter((request) => request.assignedAgentId === null)
    .sort(compareRequestsForAssignment);

  const plan: AssignmentPlan = { assigned: [], unassigned: [] };
  for (const request of queue) {
    const choice = chooseAgent(request, agents, remaining);
    if ("agentId" in choice) {
      remaining.set(choice.agentId, (remaining.get(choice.agentId) ?? 0) - request.effortPoints);
      plan.assigned.push({ requestId: request.id, agentId: choice.agentId });
    } else {
      plan.unassigned.push({ requestId: request.id, reason: choice.reason });
    }
  }
  return plan;
}
