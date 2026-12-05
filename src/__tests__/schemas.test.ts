import { describe, expect, it } from "vitest";
import { getSchema } from "@/lib/crud/schemas";
import { FIELDS } from "@/lib/crud/fields";
import { CRUD_TABLES } from "@/lib/crud/permissions";

const id = (c: string) => c.repeat(24);

const teacher = {
  username: "j.smith",
  password: "s3cret-pass",
  name: "John",
  surname: "Smith",
  email: "",
  phone: "",
  address: "1 Main St",
  bloodType: "A+",
  sex: "male",
  birthday: "1990-04-02",
  img: "",
  subjects: [id("a")],
  classes: [],
};

describe("form fields and schemas stay in sync", () => {
  it("every form field exists in its schema", () => {
    for (const table of CRUD_TABLES) {
      const schema: any = getSchema(table, "create");
      const shape = (schema._def.schema ?? schema).shape;
      for (const field of FIELDS[table]) {
        expect(shape, `${table}.${field.name}`).toHaveProperty(field.name);
      }
    }
  });
});

describe("person schemas", () => {
  it("requires a password on create but not on update", () => {
    expect(getSchema("teacher", "create").safeParse({ ...teacher, password: "" }).success).toBe(false);
    const update = getSchema("teacher", "update").safeParse({ ...teacher, password: "" });
    expect(update.success).toBe(true);
    expect((update as any).data.password).toBeUndefined();
  });

  it("turns empty optional inputs into undefined", () => {
    const result: any = getSchema("teacher", "create").safeParse(teacher);
    expect(result.success).toBe(true);
    expect(result.data.email).toBeUndefined();
    expect(result.data.phone).toBeUndefined();
  });

  it("rejects bad ids, emails and usernames", () => {
    const schema = getSchema("teacher", "create");
    expect(schema.safeParse({ ...teacher, subjects: ["nope"] }).success).toBe(false);
    expect(schema.safeParse({ ...teacher, email: "not-an-email" }).success).toBe(false);
    expect(schema.safeParse({ ...teacher, username: "has spaces" }).success).toBe(false);
  });
});

describe("numbers", () => {
  const cls = { name: "4B", grade: id("a"), supervisor: "" };
  it("treats an empty number as missing, not 0", () => {
    const r = getSchema("class", "create").safeParse({ ...cls, capacity: "" });
    expect(r.success).toBe(false);
  });
  it("coerces numeric strings", () => {
    const r: any = getSchema("class", "create").safeParse({ ...cls, capacity: "30" });
    expect(r.success).toBe(true);
    expect(r.data.capacity).toBe(30);
    expect(r.data.supervisor).toBeUndefined();
  });
  it("keeps scores between 0 and 100", () => {
    const base = { student: id("a"), exam: id("b"), assignment: "" };
    expect(getSchema("result", "create").safeParse({ ...base, score: "101" }).success).toBe(false);
    expect(getSchema("result", "create").safeParse({ ...base, score: "-1" }).success).toBe(false);
    expect(getSchema("result", "create").safeParse({ ...base, score: "88.5" }).success).toBe(true);
  });
});

describe("cross-field rules", () => {
  it("needs exactly one of exam / assignment on a result", () => {
    const s = getSchema("result", "create");
    const base = { score: "50", student: id("a") };
    expect(s.safeParse({ ...base, exam: "", assignment: "" }).success).toBe(false);
    expect(s.safeParse({ ...base, exam: id("b"), assignment: id("c") }).success).toBe(false);
    expect(s.safeParse({ ...base, exam: "", assignment: id("c") }).success).toBe(true);
  });

  it("needs end times after start times", () => {
    const s = getSchema("exam", "create");
    const base = { title: "Algebra", lesson: id("a") };
    expect(
      s.safeParse({ ...base, startTime: "2025-01-01T10:00:00Z", endTime: "2025-01-01T09:00:00Z" }).success
    ).toBe(false);
    expect(
      s.safeParse({ ...base, startTime: "2025-01-01T09:00:00Z", endTime: "2025-01-01T10:00:00Z" }).success
    ).toBe(true);
  });

  it("reads checkbox values as booleans", () => {
    const s = getSchema("attendance", "create");
    const base = { date: "2025-01-01", student: id("a"), lesson: id("b") };
    expect((s.safeParse({ ...base, present: "on" }) as any).data.present).toBe(true);
    expect((s.safeParse({ ...base, present: false }) as any).data.present).toBe(false);
  });
});
