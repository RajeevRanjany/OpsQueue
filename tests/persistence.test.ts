import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/server/db";
import { createRequest, getAgentSummaries, getRequestViews, runAssignments } from "@/server/service";
import { type TempDatabase, useTempDatabase } from "./helpers";

let database: TempDatabase;

beforeEach(() => {
  database = useTempDatabase();
});

afterEach(() => {
  database.remove();
});

describe("persistence", () => {
  it("keeps data and assignments across a close and reopen without reseeding", () => {
    const created = createRequest(
      { title: "Rotate API keys", priority: 1, skill: "api", effortPoints: 1 },
      new Date("2026-11-11T08:00:00.000Z"),
    );
    expect(created.id).toBe("R110");
    const summary = runAssignments();
    expect(summary.assignedCount).toBeGreaterThan(0);

    const requestsBefore = getRequestViews();
    const agentsBefore = getAgentSummaries();
    const metaBefore = getDb().prepare("SELECT key, value FROM meta").all();

    closeDb();

    expect(getRequestViews()).toEqual(requestsBefore);
    expect(getAgentSummaries()).toEqual(agentsBefore);
    expect(getDb().prepare("SELECT key, value FROM meta").all()).toEqual(metaBefore);
    expect(getRequestViews()).toHaveLength(10);
    expect(getRequestViews().find((item) => item.id === "R110")).toMatchObject({
      title: "Rotate API keys",
      createdAt: "2026-11-11T08:00:00.000Z",
    });
    expect(runAssignments().assignedCount).toBe(0);
  });

  it("uses the temporary database path, not data/", () => {
    expect(getDb().name).toBe(database.filePath);
  });
});
