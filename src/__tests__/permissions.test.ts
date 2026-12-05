import { describe, expect, it } from "vitest";
import { CRUD_TABLES, canManage } from "@/lib/crud/permissions";

describe("canManage", () => {
  it("lets admins manage every table", () => {
    for (const table of CRUD_TABLES) expect(canManage("admin", table)).toBe(true);
  });

  it("lets teachers manage only class work, not people or structure", () => {
    for (const table of ["exam", "assignment", "result", "attendance", "event", "announcement"]) {
      expect(canManage("teacher", table)).toBe(true);
    }
    for (const table of ["teacher", "student", "parent", "subject", "class", "lesson"]) {
      expect(canManage("teacher", table)).toBe(false);
    }
  });

  it("never lets students or parents edit anything", () => {
    for (const table of CRUD_TABLES) {
      expect(canManage("student", table)).toBe(false);
      expect(canManage("parent", table)).toBe(false);
    }
  });

  it("rejects missing roles and unknown tables", () => {
    expect(canManage(undefined, "exam")).toBe(false);
    expect(canManage(null, "exam")).toBe(false);
    expect(canManage("admin", "admins")).toBe(false);
    expect(canManage("admin", "__proto__")).toBe(false);
  });
});
