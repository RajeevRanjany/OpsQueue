export const SKILLS = ["api", "ui", "data", "security"] as const;

export const PRIORITIES = [1, 2, 3] as const;

export const UNASSIGNED_REASONS = ["no_matching_skill", "no_capacity"] as const;

export const TITLE_MIN_LENGTH = 3;
export const TITLE_MAX_LENGTH = 120;

export const EFFORT_MIN = 1;
export const EFFORT_MAX = 5;

export const REQUEST_ID_PREFIX = "R";

export const SKILL_LABELS: Record<(typeof SKILLS)[number], string> = {
  api: "API",
  ui: "UI",
  data: "Data",
  security: "Security",
};

export const PRIORITY_LABELS: Record<(typeof PRIORITIES)[number], string> = {
  1: "P1 High",
  2: "P2 Medium",
  3: "P3 Low",
};

export const UNASSIGNED_REASON_LABELS: Record<(typeof UNASSIGNED_REASONS)[number], string> = {
  no_matching_skill: "No agent has this skill",
  no_capacity: "No agent has enough capacity",
};

export const PENDING_ASSIGNMENT_LABEL = "Waiting for assignment run";
