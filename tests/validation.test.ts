import { describe, expect, it } from "vitest";
import { validateNewRequest } from "@/domain/validation";

const valid = { title: "Fix login page", priority: 2, skill: "ui", effortPoints: 3 };

function errorsFor(body: unknown) {
  const result = validateNewRequest(body);
  if (result.ok) {
    throw new Error("Expected validation to fail");
  }
  return result.fields;
}

describe("validateNewRequest", () => {
  it("accepts a valid body and trims the title", () => {
    expect(validateNewRequest({ ...valid, title: "  Fix login page  " })).toEqual({ ok: true, value: valid });
  });

  describe("title", () => {
    it("rejects 2 characters", () => {
      expect(errorsFor({ ...valid, title: "ab" })).toHaveProperty("title");
    });

    it("accepts 3 characters", () => {
      expect(validateNewRequest({ ...valid, title: "abc" }).ok).toBe(true);
    });

    it("accepts 120 characters", () => {
      expect(validateNewRequest({ ...valid, title: "a".repeat(120) }).ok).toBe(true);
    });

    it("rejects 121 characters", () => {
      expect(errorsFor({ ...valid, title: "a".repeat(121) })).toHaveProperty("title");
    });

    it("rejects whitespace only", () => {
      expect(errorsFor({ ...valid, title: "     " })).toHaveProperty("title");
    });

    it("measures length after trimming", () => {
      expect(errorsFor({ ...valid, title: "  ab  " })).toHaveProperty("title");
    });
  });

  describe("priority", () => {
    it.each([0, 4, 1.5, "1"])("rejects %j", (priority) => {
      expect(errorsFor({ ...valid, priority })).toEqual({ priority: "Priority must be 1, 2 or 3" });
    });

    it.each([1, 2, 3])("accepts %j", (priority) => {
      expect(validateNewRequest({ ...valid, priority }).ok).toBe(true);
    });
  });

  describe("effortPoints", () => {
    it.each([0, 6, 2.5, "2"])("rejects %j", (effortPoints) => {
      expect(errorsFor({ ...valid, effortPoints })).toEqual({
        effortPoints: "Effort must be a whole number from 1 to 5",
      });
    });

    it.each([1, 5])("accepts %j", (effortPoints) => {
      expect(validateNewRequest({ ...valid, effortPoints }).ok).toBe(true);
    });
  });

  describe("skill", () => {
    it("rejects an unknown skill", () => {
      expect(errorsFor({ ...valid, skill: "devops" })).toEqual({ skill: "Skill must be api, ui, data or security" });
    });
  });

  describe("shape", () => {
    it("reports every missing field", () => {
      expect(errorsFor({})).toEqual({
        title: "Title is required",
        priority: "Priority is required",
        skill: "Skill is required",
        effortPoints: "Effort is required",
      });
    });

    it.each(["id", "createdAt", "assignedAgentId", "notes"])("rejects the extra field %s", (field) => {
      expect(errorsFor({ ...valid, [field]: "x" })).toEqual({ [field]: "Unknown field" });
    });

    it.each([null, [], "text", 42])("rejects the non-object body %j", (body) => {
      const result = validateNewRequest(body);
      expect(result).toEqual({ ok: false, message: "Request body must be a JSON object", fields: {} });
    });
  });
});
