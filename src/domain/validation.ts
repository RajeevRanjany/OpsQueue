import { z } from "zod";
import {
  EFFORT_MAX,
  EFFORT_MIN,
  PRIORITIES,
  SKILLS,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from "./constants";
import type { FieldErrors, NewRequestInput } from "./types";

const FIELD_NAMES = ["title", "priority", "skill", "effortPoints"] as const;
type FieldName = (typeof FIELD_NAMES)[number];

const FIELD_LABELS: Record<FieldName, string> = {
  title: "Title",
  priority: "Priority",
  skill: "Skill",
  effortPoints: "Effort",
};

function listWithOr(values: readonly (string | number)[]): string {
  return `${values.slice(0, -1).join(", ")} or ${values[values.length - 1]}`;
}

const FIELD_RULES: Record<FieldName, string> = {
  title: `Title must be ${TITLE_MIN_LENGTH} to ${TITLE_MAX_LENGTH} characters`,
  priority: `Priority must be ${listWithOr(PRIORITIES)}`,
  skill: `Skill must be ${listWithOr(SKILLS)}`,
  effortPoints: `Effort must be a whole number from ${EFFORT_MIN} to ${EFFORT_MAX}`,
};

export const UNKNOWN_FIELD_MESSAGE = "Unknown field";
export const NOT_AN_OBJECT_MESSAGE = "Request body must be a JSON object";

const priorityValues = PRIORITIES.map((priority) => z.literal(priority));

export const newRequestSchema = z.strictObject({
  title: z.string().trim().min(TITLE_MIN_LENGTH).max(TITLE_MAX_LENGTH),
  priority: z.union(priorityValues),
  skill: z.enum(SKILLS),
  effortPoints: z.number().int().min(EFFORT_MIN).max(EFFORT_MAX),
});

export type ValidationResult =
  | { ok: true; value: NewRequestInput }
  | { ok: false; message: string; fields: FieldErrors };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFieldName(key: PropertyKey | undefined): key is FieldName {
  return FIELD_NAMES.some((name) => name === key);
}

function describeIssues(body: Record<string, unknown>, issues: readonly z.core.$ZodIssue[]): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        fields[key] = UNKNOWN_FIELD_MESSAGE;
      }
      continue;
    }
    const field = issue.path[0];
    if (isFieldName(field) && !(field in fields)) {
      fields[field] = body[field] === undefined ? `${FIELD_LABELS[field]} is required` : FIELD_RULES[field];
    }
  }
  return fields;
}

export function validateNewRequest(body: unknown): ValidationResult {
  if (!isPlainObject(body)) {
    return { ok: false, message: NOT_AN_OBJECT_MESSAGE, fields: {} };
  }
  const result = newRequestSchema.safeParse(body);
  if (result.success) {
    return { ok: true, value: result.data };
  }
  return { ok: false, message: "Request is invalid", fields: describeIssues(body, result.error.issues) };
}
