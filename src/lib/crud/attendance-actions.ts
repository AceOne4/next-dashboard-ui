"use server";
/**
 * Bulk attendance: a teacher picks one of their lessons and a date, then marks
 * every student in that lesson's class present or absent in one go.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import dbConnect from "@/lib/mongoDB";
import { HttpError, requireUser, type SessionUser } from "@/lib/authz";
import { Attendance, Lesson, Student } from "@/models";

export type SheetRow = {
  studentId: string;
  name: string;
  present: boolean | null; // null = not recorded yet for this date
};

export type SheetResult =
  | { ok: true; lessonName: string; className: string; rows: SheetRow[] }
  | { ok: false; error: string };

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");

/** A calendar day as a UTC range, so the same day always matches. */
function dayRange(date: string) {
  const start = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) throw new HttpError(400, "Invalid date");
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

async function loadLessonForUser(user: SessionUser, lessonId: string) {
  if (user.role !== "admin" && user.role !== "teacher") {
    throw new HttpError(403, "Only teachers and admins can take attendance");
  }
  await dbConnect();
  const lesson = await Lesson.findById(lessonId)
    .populate("class", "name")
    .lean<{ _id: unknown; name: string; teacher?: unknown; class?: { _id: unknown; name: string } }>();
  if (!lesson) throw new HttpError(404, "Lesson not found");
  if (user.role === "teacher" && String(lesson.teacher) !== user.id) {
    throw new HttpError(403, "You can only take attendance for your own lessons");
  }
  if (!lesson.class) throw new HttpError(400, "This lesson isn't linked to a class");
  return lesson as typeof lesson & { class: { _id: unknown; name: string } };
}

const errorResult = (error: unknown): { ok: false; error: string } => {
  if (error instanceof HttpError) return { ok: false, error: error.message };
  if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Invalid input" };
  console.error("[attendance]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
};

export async function loadAttendanceSheet(lessonId: string, date: string): Promise<SheetResult> {
  try {
    const user = await requireUser();
    objectId.parse(lessonId);
    day.parse(date);
    const lesson = await loadLessonForUser(user, lessonId);
    const { start, end } = dayRange(date);

    const [students, records] = await Promise.all([
      Student.find({ class: lesson.class._id })
        .select("name surname")
        .sort({ name: 1, surname: 1 })
        .lean(),
      Attendance.find({ lesson: lessonId, date: { $gte: start, $lt: end } })
        .select("student present")
        .lean(),
    ]);

    const recorded = new Map(records.map((r: any) => [String(r.student), !!r.present]));
    return {
      ok: true,
      lessonName: lesson.name,
      className: lesson.class.name,
      rows: students.map((s: any) => ({
        studentId: String(s._id),
        name: `${s.name} ${s.surname}`.trim(),
        present: recorded.has(String(s._id)) ? recorded.get(String(s._id))! : null,
      })),
    };
  } catch (error) {
    return errorResult(error);
  }
}

const sheetSchema = z.object({
  lessonId: objectId,
  date: day,
  records: z
    .array(z.object({ studentId: objectId, present: z.boolean() }))
    .min(1, "There are no students to save")
    .max(500),
});

export async function saveAttendanceSheet(input: {
  lessonId: string;
  date: string;
  records: { studentId: string; present: boolean }[];
}): Promise<{ ok: true; saved: number } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const { lessonId, date, records } = sheetSchema.parse(input);
    const lesson = await loadLessonForUser(user, lessonId);
    const { start, end } = dayRange(date);

    // Every student must actually be in this lesson's class.
    const ids = records.map((r) => r.studentId);
    const inClass = await Student.countDocuments({ _id: { $in: ids }, class: lesson.class._id });
    if (inClass !== new Set(ids).size) {
      throw new HttpError(400, "Some students are not in this class. Reload and try again.");
    }

    for (const { studentId, present } of records) {
      const record = await Attendance.findOneAndUpdate(
        { lesson: lessonId, student: studentId, date: { $gte: start, $lt: end } },
        { $set: { present }, $setOnInsert: { lesson: lessonId, student: studentId, date: start } },
        { upsert: true, new: true }
      ).lean<{ _id: unknown }>();
      if (record) {
        await Promise.all([
          Student.updateOne({ _id: studentId }, { $addToSet: { attendances: record._id } }),
          Lesson.updateOne({ _id: lessonId }, { $addToSet: { attendances: record._id } }),
        ]);
      }
    }

    revalidatePath("/", "layout");
    return { ok: true, saved: records.length };
  } catch (error) {
    return errorResult(error);
  }
}
