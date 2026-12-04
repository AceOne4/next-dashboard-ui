import { NextResponse } from "next/server";
import {
  EVERYONE,
  assertCanViewStudent,
  assertStaff,
  parsePaging,
  requireObjectId,
  withAuth,
} from "@/lib/authz";
import { lessonsForStudents, lessonsForTeacher } from "@/lib/queries";

// ?Tlesson=<teacherId>  -> lessons taught by that teacher (staff only)
// ?Slesson=<studentId>  -> lessons for that student (staff, the student, or their parent)
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const params = req.nextUrl.searchParams;
  const paging = parsePaging(req);

  if (params.has("Tlesson")) {
    assertStaff(user);
    const teacherId = requireObjectId(params.get("Tlesson"));
    return NextResponse.json(await lessonsForTeacher(teacherId, paging));
  }

  const studentId = requireObjectId(params.get("Slesson"));
  await assertCanViewStudent(user, studentId);
  return NextResponse.json(await lessonsForStudents([studentId], paging));
});
