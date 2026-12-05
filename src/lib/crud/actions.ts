"use server";
/**
 * Create / update / delete for every table, plus dropdown options for forms.
 *
 * Every action:
 *   1. reads the user from the session (never from the request),
 *   2. checks the role may manage the table (permissions.ts),
 *   3. for teachers, checks the specific records are theirs,
 *   4. validates input with the shared Zod schema,
 *   5. keeps the two-way references between collections in sync
 *      (e.g. lesson.exams ↔ exam.lesson).
 */
import bcrypt from "bcryptjs";
import type { Model } from "mongoose";
import { revalidatePath } from "next/cache";
import dbConnect from "@/lib/mongoDB";
import { requireUser, type SessionUser, HttpError } from "@/lib/authz";
import { classIdsForTeacher } from "@/lib/queries";
import { pusherServer } from "@/lib/pusher-server";
import {
  Announcement,
  Assignment,
  Attendance,
  Class,
  Event,
  Exam,
  Grade,
  Lesson,
  Parent,
  Result,
  Student,
  Subject,
  Teacher,
} from "@/models";
import { canManage, isCrudTable, type CrudTable } from "./permissions";
import { getSchema, type EntityValues } from "./schemas";
import { FIELDS, type OptionSource } from "./fields";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

type Option = { value: string; label: string };

const MODELS: Record<CrudTable, Model<any>> = {
  teacher: Teacher,
  student: Student,
  parent: Parent,
  subject: Subject,
  class: Class,
  lesson: Lesson,
  exam: Exam,
  assignment: Assignment,
  result: Result,
  attendance: Attendance,
  event: Event,
  announcement: Announcement,
};

/**
 * Two-way references. When `field` on a record of this table changes, the
 * record's id is added to / removed from `inverse` (an array) on `model`.
 */
type Relation = { field: string; model: Model<any>; inverse: string };

const RELATIONS: Record<CrudTable, Relation[]> = {
  teacher: [{ field: "subjects", model: Subject, inverse: "teachers" }],
  student: [
    { field: "parent", model: Parent, inverse: "students" },
    { field: "class", model: Class, inverse: "students" },
    { field: "grade", model: Grade, inverse: "students" },
  ],
  parent: [],
  subject: [{ field: "teachers", model: Teacher, inverse: "subjects" }],
  class: [{ field: "grade", model: Grade, inverse: "classes" }],
  lesson: [
    { field: "subject", model: Subject, inverse: "lessons" },
    { field: "class", model: Class, inverse: "lessons" },
    { field: "teacher", model: Teacher, inverse: "lessons" },
  ],
  exam: [{ field: "lesson", model: Lesson, inverse: "exams" }],
  assignment: [{ field: "lesson", model: Lesson, inverse: "assignments" }],
  result: [
    { field: "exam", model: Exam, inverse: "results" },
    { field: "assignment", model: Assignment, inverse: "results" },
    { field: "student", model: Student, inverse: "results" },
  ],
  attendance: [
    { field: "student", model: Student, inverse: "attendances" },
    { field: "lesson", model: Lesson, inverse: "attendances" },
  ],
  event: [{ field: "class", model: Class, inverse: "events" }],
  announcement: [{ field: "class", model: Class, inverse: "announcements" }],
};

/** One-way references that still must point at a real record. */
const EXTRA_REFS: Partial<Record<CrudTable, { field: string; model: Model<any> }[]>> = {
  teacher: [{ field: "classes", model: Class }],
  class: [{ field: "supervisor", model: Teacher }],
};

const PEOPLE: CrudTable[] = ["teacher", "student", "parent"];

const toIds = (value: unknown): string[] =>
  (Array.isArray(value) ? value : value == null ? [] : [value])
    .map((v: any) => String(v?._id ?? v))
    .filter(Boolean);

const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult => ({
  ok: false,
  error,
  fieldErrors,
});

// ---------------------------------------------------------------------------
// Teacher scope: a teacher may only touch records tied to their own lessons
// and classes.
// ---------------------------------------------------------------------------

async function teacherLessonIds(teacherId: string) {
  const lessons = await Lesson.find({ teacher: teacherId }).select("_id").lean();
  return lessons.map((l: any) => String(l._id));
}

async function lessonOfExamOrAssignment(values: EntityValues) {
  if (values.exam) {
    const exam = await Exam.findById(values.exam).select("lesson").lean<{ lesson?: unknown }>();
    return exam?.lesson ? String(exam.lesson) : null;
  }
  if (values.assignment) {
    const a = await Assignment.findById(values.assignment).select("lesson").lean<{ lesson?: unknown }>();
    return a?.lesson ? String(a.lesson) : null;
  }
  return null;
}

/** Throws 403 if a teacher may not create/keep a record with these values. */
async function assertTeacherScope(user: SessionUser, table: CrudTable, values: EntityValues) {
  if (user.role !== "teacher") return;

  const lessons = await teacherLessonIds(user.id);
  const classes = await classIdsForTeacher(user.id);
  const deny = (msg: string) => {
    throw new HttpError(403, msg);
  };

  switch (table) {
    case "exam":
    case "assignment":
      if (!lessons.includes(String(values.lesson))) deny("You can only add these to your own lessons");
      return;

    case "attendance": {
      if (!lessons.includes(String(values.lesson))) deny("You can only take attendance for your own lessons");
      const lesson = await Lesson.findById(values.lesson).select("class").lean<{ class?: unknown }>();
      const student = await Student.findById(values.student).select("class").lean<{ class?: unknown }>();
      if (!lesson || !student || String(lesson.class) !== String(student.class)) {
        deny("That student is not in this lesson's class");
      }
      return;
    }

    case "result": {
      const student = await Student.findById(values.student).select("class").lean<{ class?: unknown }>();
      if (!student || !classes.includes(String(student.class))) deny("That student is not in one of your classes");
      const lessonId = await lessonOfExamOrAssignment(values);
      if (!lessonId || !lessons.includes(lessonId)) deny("You can only grade exams and assignments from your own lessons");
      return;
    }

    case "event":
    case "announcement":
      if (!values.class) deny("Teachers must choose one of their classes (school-wide posts are admin-only)");
      if (!classes.includes(String(values.class))) deny("You can only post to your own classes");
      return;

    default:
      deny("Forbidden");
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function assertRefsExist(table: CrudTable, values: EntityValues) {
  const refs = [
    ...RELATIONS[table].map(({ field, model }) => ({ field, model })),
    ...(EXTRA_REFS[table] ?? []),
  ];
  for (const { field, model } of refs) {
    const ids = toIds(values[field]);
    if (ids.length === 0) continue;
    const found = await model.countDocuments({ _id: { $in: ids } });
    if (found !== new Set(ids).size) {
      throw new HttpError(400, `Unknown ${field}: it may have been deleted. Refresh and try again.`);
    }
  }
}

async function syncRelations(
  table: CrudTable,
  id: string,
  before: EntityValues | null,
  after: EntityValues | null
) {
  for (const { field, model, inverse } of RELATIONS[table]) {
    const oldIds = toIds(before?.[field]);
    const newIds = toIds(after?.[field]);
    const removed = oldIds.filter((x) => !newIds.includes(x));
    const added = newIds.filter((x) => !oldIds.includes(x));
    if (removed.length) {
      await model.updateMany({ _id: { $in: removed } }, { $pull: { [inverse]: id } });
    }
    if (added.length) {
      await model.updateMany({ _id: { $in: added } }, { $addToSet: { [inverse]: id } });
    }
  }
}

function friendlyDbError(error: unknown): ActionResult | null {
  const e = error as { code?: number; keyValue?: Record<string, unknown> };
  if (e?.code === 11000) {
    const field = Object.keys(e.keyValue ?? {})[0] ?? "value";
    return fail(`That ${field} is already in use`, { [field]: `This ${field} is already taken` });
  }
  return null;
}

function toResult(error: unknown, context: string): ActionResult {
  if (error instanceof HttpError) return fail(error.message);
  const dbError = friendlyDbError(error);
  if (dbError) return dbError;
  console.error(`[crud] ${context} failed:`, error);
  return fail("Something went wrong. Please try again.");
}

/** For update: blank optional single refs should be removed, not kept. */
function buildUpdate(values: EntityValues, table: CrudTable) {
  const $set: EntityValues = {};
  const $unset: Record<string, ""> = {};
  for (const field of FIELDS[table]) {
    if (field.name === "password") continue;
    const value = values[field.name];
    if (value === undefined) $unset[field.name] = "";
    else $set[field.name] = value;
  }
  return Object.keys($unset).length ? { $set, $unset } : { $set };
}

async function notify(table: CrudTable, record: EntityValues, user: SessionUser) {
  if (table !== "announcement" && table !== "event") return;
  const kind = table; // "announcement" | "event"
  const payload = {
    _id: String(record._id),
    sender: { id: user.id, role: user.role },
    type: kind,
    content: `New ${kind}: ${record.title}`,
    relatedId: String(record._id),
    createdAt: new Date().toISOString(),
  };
  const [channel, event] = record.class
    ? [`private-class-${record.class}-${kind}`, `new-${kind}`]
    : [`general-${kind}`, `new-general-${kind}`];
  try {
    await pusherServer.trigger(channel, event, payload);
  } catch (error) {
    // A failed notification shouldn't undo the save.
    console.error("[crud] notification failed:", error);
  }
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export async function saveEntity(
  table: string,
  id: string | null,
  input: EntityValues
): Promise<ActionResult> {
  try {
    if (!isCrudTable(table)) return fail("Unknown table");
    const user = await requireUser();
    if (!canManage(user.role, table)) return fail("You don't have permission to do that");

    const mode = id ? "update" : "create";
    const parsed = getSchema(table, mode).safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        fieldErrors[key] ??= issue.message;
      }
      return fail("Please fix the highlighted fields", fieldErrors);
    }
    const values: EntityValues = { ...parsed.data };

    await dbConnect();
    const model = MODELS[table];

    let before: EntityValues | null = null;
    if (id) {
      if (!/^[a-f0-9]{24}$/i.test(id)) return fail("Invalid id");
      before = await model.findById(id).lean<EntityValues>();
      if (!before) return fail("This record no longer exists");
      // A teacher must own the record as it is now, and as it will be.
      await assertTeacherScope(user, table, before);
    }
    await assertTeacherScope(user, table, values);
    await assertRefsExist(table, values);

    if (PEOPLE.includes(table) && values.password) {
      values.password = await bcrypt.hash(values.password, 10);
    }

    let saved: EntityValues;
    if (id) {
      const update = buildUpdate(values, table);
      if (values.password) (update.$set as EntityValues).password = values.password;
      saved = (await model
        .findByIdAndUpdate(id, update, { new: true, runValidators: true })
        .lean<EntityValues>())!;
    } else {
      saved = (await model.create(values)).toObject();
    }

    await syncRelations(table, String(saved._id), before, saved);
    if (!id) await notify(table, saved, user);

    revalidateAll();
    return { ok: true, id: String(saved._id) };
  } catch (error) {
    return toResult(error, `save ${table}`);
  }
}

export async function deleteEntity(table: string, id: string): Promise<ActionResult> {
  try {
    if (!isCrudTable(table)) return fail("Unknown table");
    const user = await requireUser();
    if (!canManage(user.role, table)) return fail("You don't have permission to do that");
    if (!/^[a-f0-9]{24}$/i.test(id)) return fail("Invalid id");

    await dbConnect();
    const model = MODELS[table];
    const record = await model.findById(id).lean<EntityValues>();
    if (!record) return { ok: true }; // already gone
    await assertTeacherScope(user, table, record);

    // Refuse deletes that would leave other records pointing at nothing.
    switch (table) {
      case "parent":
        if (await Student.exists({ parent: id }))
          return fail("This parent still has students. Assign them to another parent first.");
        break;
      case "class":
        if (await Student.exists({ class: id }))
          return fail("This class still has students. Move them to another class first.");
        break;
      case "lesson":
        if ((await Exam.exists({ lesson: id })) || (await Assignment.exists({ lesson: id })))
          return fail("This lesson still has exams or assignments. Delete those first.");
        break;
    }

    await syncRelations(table, id, record, null);

    // Clean up records that only make sense with their parent.
    switch (table) {
      case "student": {
        const [results, attendance] = await Promise.all([
          Result.find({ student: id }).select("_id exam assignment").lean(),
          Attendance.find({ student: id }).select("_id lesson").lean(),
        ]);
        await Promise.all([
          Exam.updateMany({}, { $pull: { results: { $in: results.map((r: any) => r._id) } } }),
          Assignment.updateMany({}, { $pull: { results: { $in: results.map((r: any) => r._id) } } }),
          Lesson.updateMany({}, { $pull: { attendances: { $in: attendance.map((a: any) => a._id) } } }),
          Result.deleteMany({ student: id }),
          Attendance.deleteMany({ student: id }),
        ]);
        break;
      }
      case "teacher":
        await Promise.all([
          Class.updateMany({ supervisor: id }, { $unset: { supervisor: "" } }),
          Lesson.updateMany({ teacher: id }, { $unset: { teacher: "" } }),
        ]);
        break;
      case "subject":
        await Lesson.updateMany({ subject: id }, { $unset: { subject: "" } });
        break;
      case "class":
        await Promise.all([
          Teacher.updateMany({ classes: id }, { $pull: { classes: id } }),
          Lesson.updateMany({ class: id }, { $unset: { class: "" } }),
          Event.updateMany({ class: id }, { $unset: { class: "" } }),
          Announcement.updateMany({ class: id }, { $unset: { class: "" } }),
        ]);
        break;
      case "lesson":
        await Attendance.deleteMany({ lesson: id });
        break;
      case "exam":
      case "assignment": {
        const results = await Result.find({ [table]: id }).select("_id").lean();
        const ids = results.map((r: any) => r._id);
        await Promise.all([
          Student.updateMany({}, { $pull: { results: { $in: ids } } }),
          Result.deleteMany({ _id: { $in: ids } }),
        ]);
        break;
      }
    }

    await model.deleteOne({ _id: id });
    revalidateAll();
    return { ok: true };
  } catch (error) {
    return toResult(error, `delete ${table}`);
  }
}

// ---------------------------------------------------------------------------
// Dropdown options, filtered to what this user may choose
// ---------------------------------------------------------------------------

const fullName = (p: any) => `${p.name ?? ""} ${p.surname ?? ""}`.trim() || p.username;

export async function getFormOptions(
  table: string
): Promise<Partial<Record<OptionSource, Option[]>>> {
  if (!isCrudTable(table)) return {};
  const user = await requireUser();
  if (!canManage(user.role, table)) return {};
  await dbConnect();

  const isTeacher = user.role === "teacher";
  const myClasses = isTeacher ? await classIdsForTeacher(user.id) : null;
  const myLessons = isTeacher ? await teacherLessonIds(user.id) : null;

  const sources = new Set(
    FIELDS[table].map((f) => f.source).filter(Boolean) as OptionSource[]
  );
  const options: Partial<Record<OptionSource, Option[]>> = {};

  const byId = (ids: string[] | null) => (ids ? { _id: { $in: ids } } : {});

  for (const source of Array.from(sources)) {
    switch (source) {
      case "classes": {
        const docs = await Class.find(byId(myClasses)).select("name").sort({ name: 1 }).lean();
        options.classes = docs.map((d: any) => ({ value: String(d._id), label: d.name }));
        break;
      }
      case "grades": {
        const docs = await Grade.find().select("level").sort({ level: 1 }).lean();
        options.grades = docs.map((d: any) => ({ value: String(d._id), label: `Grade ${d.level}` }));
        break;
      }
      case "teachers": {
        const docs = await Teacher.find().select("name surname username").sort({ name: 1 }).lean();
        options.teachers = docs.map((d: any) => ({ value: String(d._id), label: fullName(d) }));
        break;
      }
      case "subjects": {
        const docs = await Subject.find().select("name").sort({ name: 1 }).lean();
        options.subjects = docs.map((d: any) => ({ value: String(d._id), label: d.name }));
        break;
      }
      case "parents": {
        const docs = await Parent.find().select("name surname username").sort({ name: 1 }).lean();
        options.parents = docs.map((d: any) => ({ value: String(d._id), label: fullName(d) }));
        break;
      }
      case "students": {
        const filter = myClasses ? { class: { $in: myClasses } } : {};
        const docs = await Student.find(filter)
          .select("name surname username class")
          .populate("class", "name")
          .sort({ name: 1 })
          .lean();
        options.students = docs.map((d: any) => ({
          value: String(d._id),
          label: `${fullName(d)}${d.class?.name ? ` (${d.class.name})` : ""}`,
        }));
        break;
      }
      case "lessons": {
        const docs = await Lesson.find(byId(myLessons))
          .select("name day class")
          .populate("class", "name")
          .sort({ name: 1 })
          .lean();
        options.lessons = docs.map((d: any) => ({
          value: String(d._id),
          label: `${d.name}${d.class?.name ? ` – ${d.class.name}` : ""}${d.day ? ` (${d.day})` : ""}`,
        }));
        break;
      }
      case "exams": {
        const filter = myLessons ? { lesson: { $in: myLessons } } : {};
        const docs = await Exam.find(filter).select("title").sort({ startTime: -1 }).lean();
        options.exams = docs.map((d: any) => ({ value: String(d._id), label: d.title }));
        break;
      }
      case "assignments": {
        const filter = myLessons ? { lesson: { $in: myLessons } } : {};
        const docs = await Assignment.find(filter).select("title").sort({ dueDate: -1 }).lean();
        options.assignments = docs.map((d: any) => ({ value: String(d._id), label: d.title }));
        break;
      }
    }
  }

  return options;
}
