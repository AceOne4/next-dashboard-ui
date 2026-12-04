import { NextResponse } from "next/server";
import {
  EVERYONE,
  assertCanViewStudent,
  assertStaff,
  parsePaging,
  requireObjectId,
  withAuth,
} from "@/lib/authz";
import { assignmentsForStudents, assignmentsForTeacher } from "@/lib/queries";

// ?Tassignment=<teacherId>  -> assignments taught by that teacher (staff only)
// ?Sassignment=<studentId>  -> assignments for that student (staff, the student, or their parent)
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const params = req.nextUrl.searchParams;
  const paging = parsePaging(req);

  if (params.has("Tassignment")) {
    assertStaff(user);
    const teacherId = requireObjectId(params.get("Tassignment"));
    return NextResponse.json(await assignmentsForTeacher(teacherId, paging));
  }

  const studentId = requireObjectId(params.get("Sassignment"));
  await assertCanViewStudent(user, studentId);
  return NextResponse.json(await assignmentsForStudents([studentId], paging));
});
