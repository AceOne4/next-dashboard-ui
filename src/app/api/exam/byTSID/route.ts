import { NextResponse } from "next/server";
import {
  EVERYONE,
  assertCanViewStudent,
  assertStaff,
  parsePaging,
  requireObjectId,
  withAuth,
} from "@/lib/authz";
import { examsForStudents, examsForTeacher } from "@/lib/queries";

// ?Texam=<teacherId>  -> exams taught by that teacher (staff only)
// ?Sexam=<studentId>  -> exams for that student (staff, the student, or their parent)
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const params = req.nextUrl.searchParams;
  const paging = parsePaging(req);

  if (params.has("Texam")) {
    assertStaff(user);
    const teacherId = requireObjectId(params.get("Texam"));
    return NextResponse.json(await examsForTeacher(teacherId, paging));
  }

  const studentId = requireObjectId(params.get("Sexam"));
  await assertCanViewStudent(user, studentId);
  return NextResponse.json(await examsForStudents([studentId], paging));
});
