import { describe, expect, it } from "vitest";
import seed from "../seed.json";
import { planAssignments } from "@/domain/assignment";
import type { AssignmentPlan, PlanningAgent, PlanningRequest, Skill } from "@/domain/types";

const seedAgents: PlanningAgent[] = seed.agents.map((agent) => ({
  id: agent.id,
  capacity: agent.capacity,
  skills: agent.skills as Skill[],
}));

const seedRequests: PlanningRequest[] = seed.requests.map((request) => ({
  id: request.id,
  priority: request.priority as PlanningRequest["priority"],
  createdAt: request.createdAt,
  skill: request.skill as Skill,
  effortPoints: request.effortPoints,
  assignedAgentId: null,
}));

function agent(id: string, capacity: number, skills: Skill[]): PlanningAgent {
  return { id, capacity, skills };
}

function request(overrides: Partial<PlanningRequest> & { id: string }): PlanningRequest {
  return {
    priority: 2,
    createdAt: "2026-11-10T09:00:00.000Z",
    skill: "api",
    effortPoints: 1,
    assignedAgentId: null,
    ...overrides,
  };
}

function applyPlan(requests: PlanningRequest[], plan: AssignmentPlan): PlanningRequest[] {
  const assignedTo = new Map(plan.assigned.map((item) => [item.requestId, item.agentId]));
  return requests.map((item) => ({ ...item, assignedAgentId: item.assignedAgentId ?? assignedTo.get(item.id) ?? null }));
}

function remainingCapacity(agents: PlanningAgent[], requests: PlanningRequest[]): Record<string, number> {
  return Object.fromEntries(
    agents.map((item) => [
      item.id,
      item.capacity -
        requests.filter((req) => req.assignedAgentId === item.id).reduce((sum, req) => sum + req.effortPoints, 0),
    ]),
  );
}

describe("planAssignments on the seed data", () => {
  it("produces the exact expected result in the expected order", () => {
    const plan = planAssignments(seedAgents, seedRequests);

    expect(plan.assigned).toEqual([
      { requestId: "R101", agentId: "A2" },
      { requestId: "R103", agentId: "A3" },
      { requestId: "R102", agentId: "A1" },
      { requestId: "R107", agentId: "A1" },
      { requestId: "R104", agentId: "A2" },
      { requestId: "R109", agentId: "A2" },
    ]);
    expect(plan.unassigned).toEqual([
      { requestId: "R105", reason: "no_matching_skill" },
      { requestId: "R106", reason: "no_capacity" },
      { requestId: "R108", reason: "no_capacity" },
    ]);
    expect(plan.assigned).toHaveLength(6);

    const after = applyPlan(seedRequests, plan);
    expect(remainingCapacity(seedAgents, after)).toEqual({ A1: 0, A2: 0, A3: 1 });
  });

  it("changes nothing on a second run", () => {
    const first = planAssignments(seedAgents, seedRequests);
    const afterFirst = applyPlan(seedRequests, first);
    const second = planAssignments(seedAgents, afterFirst);

    expect(second.assigned).toEqual([]);
    expect(second.unassigned).toEqual(first.unassigned);
    expect(applyPlan(afterFirst, second)).toEqual(afterFirst);
  });

  it("does not mutate its inputs", () => {
    const agents = structuredClone(seedAgents);
    const requests = structuredClone(seedRequests);
    planAssignments(agents, requests);

    expect(agents).toEqual(seedAgents);
    expect(requests).toEqual(seedRequests);
    expect(requests.map((item) => item.id)).toEqual(seedRequests.map((item) => item.id));
  });
});

describe("planAssignments eligibility", () => {
  it("records no_matching_skill when no agent has the skill", () => {
    const plan = planAssignments([agent("A1", 5, ["api"])], [request({ id: "R1", skill: "security" })]);
    expect(plan).toEqual({ assigned: [], unassigned: [{ requestId: "R1", reason: "no_matching_skill" }] });
  });

  it("records no_capacity when skilled agents lack capacity", () => {
    const plan = planAssignments([agent("A1", 2, ["api"])], [request({ id: "R1", effortPoints: 3 })]);
    expect(plan).toEqual({ assigned: [], unassigned: [{ requestId: "R1", reason: "no_capacity" }] });
  });

  it("treats capacity exactly equal to effort as eligible", () => {
    const plan = planAssignments([agent("A1", 3, ["api"])], [request({ id: "R1", effortPoints: 3 })]);
    expect(plan.assigned).toEqual([{ requestId: "R1", agentId: "A1" }]);
  });

  it("counts capacity used by earlier assignments", () => {
    const plan = planAssignments(
      [agent("A1", 4, ["api"])],
      [request({ id: "R1", effortPoints: 3, assignedAgentId: "A1" }), request({ id: "R2", effortPoints: 2 })],
    );
    expect(plan).toEqual({ assigned: [], unassigned: [{ requestId: "R2", reason: "no_capacity" }] });
  });
});

describe("planAssignments agent choice", () => {
  it("chooses the agent with the most capacity remaining after assignment", () => {
    const plan = planAssignments(
      [agent("A1", 3, ["api"]), agent("A2", 5, ["api"]), agent("A3", 4, ["api"])],
      [request({ id: "R1", effortPoints: 2 })],
    );
    expect(plan.assigned).toEqual([{ requestId: "R1", agentId: "A2" }]);
  });

  it("breaks ties by lowest agent ID using numeric ordering", () => {
    const plan = planAssignments(
      [agent("A10", 4, ["api"]), agent("A2", 4, ["api"])],
      [request({ id: "R1", effortPoints: 1 })],
    );
    expect(plan.assigned).toEqual([{ requestId: "R1", agentId: "A2" }]);
  });
});

describe("planAssignments ordering", () => {
  const singleSlot = [agent("A1", 1, ["api"])];

  it("processes higher priority first", () => {
    const requests = [request({ id: "R1", priority: 3 }), request({ id: "R2", priority: 1 })];
    const plan = planAssignments(singleSlot, requests);
    expect(plan.assigned).toEqual([{ requestId: "R2", agentId: "A1" }]);
    expect(plan.unassigned).toEqual([{ requestId: "R1", reason: "no_capacity" }]);
  });

  it("processes earlier createdAt first when priority is equal", () => {
    const requests = [
      request({ id: "R1", createdAt: "2026-11-10T10:00:00.000Z" }),
      request({ id: "R2", createdAt: "2026-11-10T09:00:00.000Z" }),
    ];
    const plan = planAssignments(singleSlot, requests);
    expect(plan.assigned).toEqual([{ requestId: "R2", agentId: "A1" }]);
    expect(plan.unassigned).toEqual([{ requestId: "R1", reason: "no_capacity" }]);
  });

  it("processes lower request ID first when priority and createdAt are equal, using numeric ordering", () => {
    const requests = [request({ id: "R1000" }), request({ id: "R999" })];
    const plan = planAssignments(singleSlot, requests);
    expect(plan.assigned).toEqual([{ requestId: "R999", agentId: "A1" }]);
    expect(plan.unassigned).toEqual([{ requestId: "R1000", reason: "no_capacity" }]);
  });
});

describe("planAssignments stability", () => {
  it("never changes an existing assignment when a higher-priority request arrives later", () => {
    const agents = [agent("A1", 3, ["api"])];
    const existing = request({ id: "R1", priority: 3, effortPoints: 3, assignedAgentId: "A1" });
    const urgent = request({ id: "R2", priority: 1, effortPoints: 1, createdAt: "2026-11-11T09:00:00.000Z" });

    const plan = planAssignments(agents, [existing, urgent]);

    expect(plan.assigned).toEqual([]);
    expect(plan.unassigned).toEqual([{ requestId: "R2", reason: "no_capacity" }]);
    expect(applyPlan([existing, urgent], plan)[0].assignedAgentId).toBe("A1");
  });
});
