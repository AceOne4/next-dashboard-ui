/**
 * Validation schemas for every editable table, matching the Mongoose models.
 * Shared by the forms (client-side validation) and the server actions
 * (the check that actually matters).
 */
import { z } from "zod";
import type { CrudTable } from "./permissions";

export type FormMode = "create" | "update";

/** Treat "" (an empty input) as "not provided". */
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const objectId = z
  .string({ required_error: "Please select an option" })
  .regex(/^[a-f0-9]{24}$/i, "Please select an option");

const optionalId = z.preprocess(blankToUndefined, objectId.optional());

const idList = z.preprocess(
  (value) => (value == null || value === "" ? [] : Array.isArray(value) ? value : [value]),
  z.array(objectId)
);

const requiredText = (label: string, max = 200) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max = 200) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

const dateValue = (label: string) =>
  z
    .string({ required_error: `${label} is required` })
    .min(1, `${label} is required`)
    .refine((v) => !Number.isNaN(new Date(v).getTime()), `${label} must be a valid date`);

const numberField = (label: string, min: number, max: number, int = false) => {
  let schema = z
    .number({
      required_error: `${label} is required`,
      invalid_type_error: `${label} must be a number`,
    })
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);
  if (int) schema = schema.int(`${label} must be a whole number`);
  // "" → undefined (required error); "12" → 12; "abc" → NaN (type error)
  return z.preprocess(
    (v) => (blankToUndefined(v) === undefined ? undefined : Number(v)),
    schema
  );
};

const passwordField = (mode: FormMode) =>
  mode === "create"
    ? z.string().min(8, "Password must be at least 8 characters").max(64)
    : // on update, leave blank to keep the current password
      z.preprocess(
        blankToUndefined,
        z.string().min(8, "Password must be at least 8 characters").max(64).optional()
      );

const person = (mode: FormMode) => ({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Only letters, numbers, . _ and -"),
  password: passwordField(mode),
  name: requiredText("First name", 50),
  surname: requiredText("Last name", 50),
  email: z.preprocess(blankToUndefined, z.string().trim().email("Invalid email").optional()),
  address: requiredText("Address"),
});

const bloodType = z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], {
  errorMap: () => ({ message: "Select a blood type" }),
});
const sex = z.enum(["male", "female"], {
  errorMap: () => ({ message: "Select a sex" }),
});
const img = z.preprocess(
  blankToUndefined,
  z.string().trim().url("Image must be a URL").optional()
);

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

const endAfterStart =
  (start: string, end: string) => (data: Record<string, any>) =>
    !data[start] || !data[end] || new Date(data[end]) > new Date(data[start]);

export function getSchema(table: CrudTable, mode: FormMode) {
  switch (table) {
    case "teacher":
      return z.object({
        ...person(mode),
        phone: optionalText(30),
        bloodType,
        sex,
        birthday: dateValue("Birthday"),
        img,
        subjects: idList,
        classes: idList,
      });

    case "student":
      return z.object({
        ...person(mode),
        phone: optionalText(30),
        bloodType,
        sex,
        birthday: dateValue("Birthday"),
        img,
        parent: objectId,
        class: objectId,
        grade: objectId,
      });

    case "parent":
      return z.object({
        ...person(mode),
        phone: requiredText("Phone", 30),
      });

    case "subject":
      return z.object({
        name: requiredText("Subject name", 60),
        teachers: idList,
      });

    case "class":
      return z.object({
        name: requiredText("Class name", 30),
        capacity: numberField("Capacity", 1, 200, true),
        grade: objectId,
        supervisor: optionalId,
      });

    case "lesson":
      return z
        .object({
          name: requiredText("Lesson name", 80),
          day: z.enum(DAYS, { errorMap: () => ({ message: "Select a day" }) }),
          startTime: dateValue("Start time"),
          endTime: dateValue("End time"),
          subject: objectId,
          class: objectId,
          teacher: objectId,
        })
        .refine(endAfterStart("startTime", "endTime"), {
          message: "End time must be after start time",
          path: ["endTime"],
        });

    case "exam":
      return z
        .object({
          title: requiredText("Title", 120),
          startTime: dateValue("Start time"),
          endTime: dateValue("End time"),
          lesson: objectId,
        })
        .refine(endAfterStart("startTime", "endTime"), {
          message: "End time must be after start time",
          path: ["endTime"],
        });

    case "assignment":
      return z
        .object({
          title: requiredText("Title", 120),
          startDate: dateValue("Start date"),
          dueDate: dateValue("Due date"),
          lesson: objectId,
        })
        .refine(endAfterStart("startDate", "dueDate"), {
          message: "Due date must be after start date",
          path: ["dueDate"],
        });

    case "result":
      return z
        .object({
          score: numberField("Score", 0, 100),
          student: objectId,
          exam: optionalId,
          assignment: optionalId,
        })
        .refine((d) => !!d.exam !== !!d.assignment, {
          message: "Link the result to either an exam or an assignment (not both)",
          path: ["exam"],
        });

    case "attendance":
      return z.object({
        date: dateValue("Date"),
        present: z.preprocess(
          (v) => v === true || v === "true" || v === "on",
          z.boolean()
        ),
        student: objectId,
        lesson: objectId,
      });

    case "event":
      return z
        .object({
          title: requiredText("Title", 120),
          description: requiredText("Description", 1000),
          startTime: dateValue("Start time"),
          endTime: dateValue("End time"),
          class: optionalId,
        })
        .refine(endAfterStart("startTime", "endTime"), {
          message: "End time must be after start time",
          path: ["endTime"],
        });

    case "announcement":
      return z.object({
        title: requiredText("Title", 120),
        description: requiredText("Description", 2000),
        date: dateValue("Date"),
        class: optionalId,
      });
  }
}

export type EntityValues = Record<string, any>;
