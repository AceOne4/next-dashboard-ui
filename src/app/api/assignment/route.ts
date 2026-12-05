import { NextResponse } from "next/server";
import { EVERYONE, parsePaging, visibleStudentIds, withAuth } from "@/lib/authz";
import { listAll, assignmentsForStudents } from "@/lib/queries";

// Staff see every assignment; students and parents only see their own / their children's.
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const paging = parsePaging(req);
  const studentIds = await visibleStudentIds(user);
  const result =
    studentIds === null
      ? await listAll("assignment", paging)
      : await assignmentsForStudents(studentIds, paging);
  return NextResponse.json(result);
});
