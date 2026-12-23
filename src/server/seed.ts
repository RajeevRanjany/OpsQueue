import { z } from "zod";
import seedFile from "../../seed.json";
import { EFFORT_MAX, EFFORT_MIN, PRIORITIES, SKILLS } from "@/domain/constants";
import type { Db } from "./db";
import { insertAgent, insertRequest, isSeeded, markSeeded } from "./repository";

const seedSchema = z.object({
  agents: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      skills: z.array(z.enum(SKILLS)),
      capacity: z.number().int().min(0),
    }),
  ),
  requests: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      priority: z.union(PRIORITIES.map((priority) => z.literal(priority))),
      createdAt: z.iso.datetime(),
      skill: z.enum(SKILLS),
      effortPoints: z.number().int().min(EFFORT_MIN).max(EFFORT_MAX),
    }),
  ),
});

export function seedDatabase(db: Db): void {
  const seed = seedSchema.parse(seedFile);
  db.transaction(() => {
    if (isSeeded(db)) {
      return;
    }
    for (const agent of seed.agents) {
      insertAgent(db, agent);
    }
    for (const request of seed.requests) {
      insertRequest(db, request);
    }
    markSeeded(db);
  }).immediate();
}
