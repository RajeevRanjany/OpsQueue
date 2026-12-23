import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getAgents } from "@/app/api/agents/route";
import { POST as runAssignment } from "@/app/api/assignments/run/route";
import { GET as getRequests, POST as postRequest } from "@/app/api/requests/route";
import { type TempDatabase, useTempDatabase } from "./helpers";

const validBody = { title: "Fix login page", priority: 2, skill: "ui", effortPoints: 3 };

function createCall(body: string, contentType = "application/json"): Promise<Response> {
  return postRequest(
    new Request("http://localhost/api/requests", {
      method: "POST",
      headers: { "content-type": contentType },
      body,
    }),
  );
}

async function snapshot() {
  return {
    agents: await (await getAgents()).json(),
    requests: await (await getRequests()).json(),
  };
}

let database: TempDatabase;

beforeEach(() => {
  database = useTempDatabase();
});

afterEach(() => {
  database.remove();
});

describe("GET routes", () => {
  it("lists the seeded agents with derived capacity", async () => {
    const response = await getAgents();
    expect(response.status).toBe(200);
    const agents = await response.json();
    expect(agents).toHaveLength(3);
    expect(agents[0]).toEqual({
      id: "A1",
      name: "Anika",
      skills: ["api", "ui"],
      capacity: 4,
      assignedEffort: 0,
      remainingCapacity: 4,
      assignedRequestIds: [],
    });
  });

  it("lists the seeded requests as unassigned with no reason", async () => {
    const requests = await (await getRequests()).json();
    expect(requests).toHaveLength(9);
    expect(requests[0]).toMatchObject({ id: "R101", assignedAgent: null, unassignedReason: null });
  });
});

describe("POST /api/requests", () => {
  it("returns 201 with a server-generated id and createdAt", async () => {
    const before = Date.now();
    const response = await createCall(JSON.stringify({ ...validBody, title: "  Fix login page  " }));
    expect(response.status).toBe(201);
    const created = await response.json();
    expect(created).toMatchObject({
      id: "R110",
      title: "Fix login page",
      priority: 2,
      skill: "ui",
      effortPoints: 3,
      assignedAgent: null,
      unassignedReason: null,
    });
    expect(created.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Date.parse(created.createdAt)).toBeGreaterThanOrEqual(before - 1000);

    const second = await (await createCall(JSON.stringify(validBody))).json();
    expect(second.id).toBe("R111");
  });

  it("rejects malformed JSON with invalid_json", async () => {
    const response = await createCall("{ not json");
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_json");
  });

  it.each(["null", "[]", "\"text\"", "7"])("rejects the JSON body %s with validation_error", async (body) => {
    const response = await createCall(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatchObject({ code: "validation_error" });
  });

  it("rejects a non-JSON content type with 415", async () => {
    const response = await createCall(JSON.stringify(validBody), "text/plain");
    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("unsupported_media_type");
  });

  it("returns field errors in the documented shape", async () => {
    const response = await createCall(JSON.stringify({ ...validBody, title: "ab", id: "R1" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: {
        code: "validation_error",
        message: "Request is invalid",
        fields: { title: "Title must be 3 to 120 characters", id: "Unknown field" },
      },
    });
  });

  it("writes nothing when input is invalid", async () => {
    const before = await snapshot();
    await createCall("{ not json");
    await createCall("null");
    await createCall(JSON.stringify(validBody), "text/plain");
    await createCall(JSON.stringify({ ...validBody, priority: "1" }));
    await createCall(JSON.stringify({ ...validBody, createdAt: "2020-01-01T00:00:00.000Z" }));
    expect(await snapshot()).toEqual(before);

    const created = await (await createCall(JSON.stringify(validBody))).json();
    expect(created.id).toBe("R110");
  });
});

describe("POST /api/assignments/run", () => {
  it("assigns the seed as specified, then changes nothing on a second run", async () => {
    const first = await runAssignment();
    expect(first.status).toBe(200);
    const firstSummary = await first.json();
    expect(firstSummary).toEqual({
      assignedCount: 6,
      assigned: [
        { requestId: "R101", agentId: "A2" },
        { requestId: "R103", agentId: "A3" },
        { requestId: "R102", agentId: "A1" },
        { requestId: "R107", agentId: "A1" },
        { requestId: "R104", agentId: "A2" },
        { requestId: "R109", agentId: "A2" },
      ],
      unassignedIds: ["R105", "R106", "R108"],
      unassigned: [
        { requestId: "R105", reason: "no_matching_skill" },
        { requestId: "R106", reason: "no_capacity" },
        { requestId: "R108", reason: "no_capacity" },
      ],
    });

    const afterFirst = await snapshot();
    expect(
      Object.fromEntries(
        afterFirst.agents.map((agent: { id: string; remainingCapacity: number }) => [agent.id, agent.remainingCapacity]),
      ),
    ).toEqual({ A1: 0, A2: 0, A3: 1 });

    const secondSummary = await (await runAssignment()).json();
    expect(secondSummary).toEqual({
      assignedCount: 0,
      assigned: [],
      unassignedIds: ["R105", "R106", "R108"],
      unassigned: firstSummary.unassigned,
    });
    expect(await snapshot()).toEqual(afterFirst);
  });

  it("reports reasons on requests and keeps new requests waiting until a run", async () => {
    await runAssignment();
    const created = await (await createCall(JSON.stringify({ ...validBody, skill: "security", effortPoints: 1 }))).json();
    expect(created.unassignedReason).toBeNull();

    const requests = await (await getRequests()).json();
    const byId = new Map(requests.map((item: { id: string }) => [item.id, item]));
    expect(byId.get("R101")).toMatchObject({ assignedAgent: { id: "A2", name: "Dev" }, unassignedReason: null });
    expect(byId.get("R105")).toMatchObject({ assignedAgent: null, unassignedReason: "no_matching_skill" });
    expect(byId.get("R110")).toMatchObject({ assignedAgent: null, unassignedReason: null });

    const summary = await (await runAssignment()).json();
    expect(summary.unassigned).toContainEqual({ requestId: "R110", reason: "no_matching_skill" });
    expect(summary.unassignedIds).toEqual(["R105", "R106", "R108", "R110"]);
  });
});
