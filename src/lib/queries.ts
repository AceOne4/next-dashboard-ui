/**
 * Server-only data layer.
 *
 * Server components, server actions and API route handlers all read data
 * through these functions. Nothing here checks permissions: callers must
 * authorize first (see src/lib/authz.ts).
 *
 * Do NOT import this file from a "use client" component. Client components
 * go through the API routes via src/lib/service-data.ts.
 */
import type { FilterQuery, Model, PopulateOptions } from "mongoose";
import dbConnect from "@/lib/mongoDB";
import {
  Admin,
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
import Message from "@/models/message";

export type Paging = { limit?: number; skip?: number };
export type ListResult<T = any> = { items: T[]; count: number };
type Populate = Array<string | PopulateOptions>;

/** Turn Mongoose docs into plain JSON (ObjectId → string, Date → ISO string). */
export const serialize = <T>(value: unknown): T =>
  JSON.parse(JSON.stringify(value)) as T;

const withId = (doc: any) => ({ ...doc, id: String(doc._id) });

async function paginatedFind(
  model: Model<any>,
  filter: FilterQuery<any>,
  { limit, skip }: Paging,
  populate: Populate = []
): Promise<ListResult> {
  await dbConnect();

  let query = model.find(filter);
  for (const field of populate) query = query.populate(field as any);
  if (skip) query = query.skip(skip);
  if (limit) query = query.limit(limit);

  const [docs, count] = await Promise.all([
    query.lean().exec(),
    model.countDocuments(filter), // total matches, not just this page
  ]);

  return serialize({ items: (docs as any[]).map(withId), count });
}

// ---------------------------------------------------------------------------
// Unfiltered lists (used by admins / staff)
// ---------------------------------------------------------------------------

const LISTS = {
  admin: { model: Admin, populate: [] },
  announcement: { model: Announcement, populate: [] },
  assignment: { model: Assignment, populate: ["lesson"] },
  attendance: { model: Attendance, populate: ["student"] },
  class: { model: Class, populate: ["grade", "lessons"] },
  event: { model: Event, populate: [] },
  exam: { model: Exam, populate: ["lesson"] },
  grade: { model: Grade, populate: [] },
  lesson: { model: Lesson, populate: ["subject", "class", "teacher"] },
  parent: { model: Parent, populate: ["students"] },
  result: { model: Result, populate: ["student"] },
  student: { model: Student, populate: ["class", "grade"] },
  subject: { model: Subject, populate: ["teachers", "lessons"] },
  teacher: { model: Teacher, populate: ["subjects", "lessons", "classes"] },
} satisfies Record<string, { model: Model<any>; populate: Populate }>;

export type ListEntity = keyof typeof LISTS;

export function listAll(entity: ListEntity, paging: Paging = {}) {
  const { model, populate } = LISTS[entity];
  return paginatedFind(model, {}, paging, populate);
}

export const getAnnouncements = (paging: Paging = {}) =>
  listAll("announcement", paging);
export const getEvents = (paging: Paging = {}) => listAll("event", paging);

// ---------------------------------------------------------------------------
// Relationship helpers
// ---------------------------------------------------------------------------

async function classIdsForStudents(studentIds: string[]) {
  await dbConnect();
  const students = await Student.find({ _id: { $in: studentIds } })
    .select("class")
    .lean<{ class?: unknown }[]>();
  return students.map((s) => s.class).filter(Boolean);
}

async function lessonIdsForStudents(studentIds: string[]) {
  const classIds = await classIdsForStudents(studentIds);
  const lessons = await Lesson.find({ class: { $in: classIds } })
    .select("_id")
    .lean();
  return lessons.map((l: any) => l._id);
}

async function lessonIdsForTeacher(teacherId: string) {
  await dbConnect();
  const lessons = await Lesson.find({ teacher: teacherId })
    .select("_id")
    .lean();
  return lessons.map((l: any) => l._id);
}

export async function classIdsForTeacher(teacherId: string) {
  await dbConnect();
  const [teacher, supervised] = await Promise.all([
    Teacher.findById(teacherId).select("classes").lean<{ classes?: unknown[] }>(),
    Class.find({ supervisor: teacherId }).select("_id").lean(),
  ]);
  const ids = [
    ...(teacher?.classes ?? []),
    ...supervised.map((c: any) => c._id),
  ].map(String);
  return Array.from(new Set(ids));
}

export async function studentIdsForParent(parentId: string) {
  await dbConnect();
  const parent = await Parent.findById(parentId)
    .select("students")
    .lean<{ students?: unknown[] }>();
  return (parent?.students ?? []).map(String);
}

// ---------------------------------------------------------------------------
// Lists scoped to specific students (student's own data, parent's children)
// ---------------------------------------------------------------------------

export async function lessonsForStudents(studentIds: string[], paging: Paging) {
  const classIds = await classIdsForStudents(studentIds);
  return paginatedFind(Lesson, { class: { $in: classIds } }, paging, LISTS.lesson.populate);
}

export async function examsForStudents(studentIds: string[], paging: Paging) {
  const lessonIds = await lessonIdsForStudents(studentIds);
  return paginatedFind(Exam, { lesson: { $in: lessonIds } }, paging, ["lesson"]);
}

export async function assignmentsForStudents(studentIds: string[], paging: Paging) {
  const lessonIds = await lessonIdsForStudents(studentIds);
  return paginatedFind(Assignment, { lesson: { $in: lessonIds } }, paging, ["lesson"]);
}

export function resultsForStudents(studentIds: string[], paging: Paging) {
  return paginatedFind(Result, { student: { $in: studentIds } }, paging, [
    { path: "student", populate: { path: "class", model: "Class" } },
  ]);
}

export function attendanceForStudents(studentIds: string[], paging: Paging) {
  return paginatedFind(Attendance, { student: { $in: studentIds } }, paging, ["student"]);
}

export async function teachersForStudent(studentId: string, paging: Paging) {
  const [classId] = await classIdsForStudents([studentId]);
  if (!classId) return { items: [], count: 0 };
  return paginatedFind(Teacher, { classes: classId }, paging);
}

// ---------------------------------------------------------------------------
// Lists scoped to a teacher
// ---------------------------------------------------------------------------

export function lessonsForTeacher(teacherId: string, paging: Paging) {
  return paginatedFind(Lesson, { teacher: teacherId }, paging, LISTS.lesson.populate);
}

export async function examsForTeacher(teacherId: string, paging: Paging) {
  const lessonIds = await lessonIdsForTeacher(teacherId);
  return paginatedFind(Exam, { lesson: { $in: lessonIds } }, paging, ["lesson"]);
}

export async function assignmentsForTeacher(teacherId: string, paging: Paging) {
  const lessonIds = await lessonIdsForTeacher(teacherId);
  return paginatedFind(Assignment, { lesson: { $in: lessonIds } }, paging, ["lesson"]);
}

export async function studentsForTeacher(teacherId: string, paging: Paging) {
  const classIds = await classIdsForTeacher(teacherId);
  return paginatedFind(Student, { class: { $in: classIds } }, paging, ["class"]);
}

// ---------------------------------------------------------------------------
// Single records
// ---------------------------------------------------------------------------

export async function getStudentById(studentId: string) {
  await dbConnect();
  const student = await Student.findById(studentId)
    .populate({
      path: "class",
      populate: [
        {
          path: "lessons",
          model: "Lesson",
          populate: { path: "subject", model: "Subject" },
        },
        { path: "students", model: "Student" },
      ],
    })
    .populate("grade")
    .lean();
  return student ? serialize<any>(withId(student)) : null;
}

export async function getTeacherById(teacherId: string) {
  await dbConnect();
  const teacher = await Teacher.findById(teacherId)
    .populate({
      path: "lessons",
      populate: { path: "subject", model: "Subject" },
    })
    .populate({
      path: "classes",
      populate: { path: "students", model: "Student" },
    })
    .lean();
  return teacher ? serialize<any>(withId(teacher)) : null;
}

export async function getParentById(parentId: string) {
  await dbConnect();
  const parent = await Parent.findById(parentId)
    .populate({
      path: "students",
      populate: {
        path: "class",
        model: "Class",
        populate: {
          path: "lessons",
          model: "Lesson",
          populate: { path: "subject", model: "Subject" },
        },
      },
    })
    .lean();
  return parent ? serialize<any>(withId(parent)) : null;
}

export async function getStudentClassId(studentId: string) {
  const [classId] = await classIdsForStudents([studentId]);
  return classId ? String(classId) : null;
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export async function getMessagesByChannel(channel: string) {
  await dbConnect();
  const messages = await Message.find({ channel }).sort({ createdAt: 1 }).lean();
  return serialize<any[]>(messages);
}

export async function createMessage(message: Record<string, unknown>) {
  await dbConnect();
  const created = await Message.create(message);
  return serialize<any>(created.toObject());
}

// ---------------------------------------------------------------------------
// Chat contacts for admins
// ---------------------------------------------------------------------------

export async function allClassesWithStudents() {
  await dbConnect();
  const classes = await Class.find().populate("students").sort({ name: 1 }).lean();
  return serialize<any[]>(classes.map(withId));
}

export async function allTeachers() {
  await dbConnect();
  const teachers = await Teacher.find().sort({ name: 1 }).lean();
  return serialize<any[]>(teachers.map(withId));
}
