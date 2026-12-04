import { NextResponse } from "next/server";
import {
  EVERYONE,
  assertCanViewStudent,
  parsePaging,
  requireObjectId,
  withAuth,
} from "@/lib/authz";
import { resultsForStudents } from "@/lib/queries";

// ?Sresult=<studentId> -> that student's results (staff, the student, or their parent)
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const studentId = requireObjectId(req.nextUrl.searchParams.get("Sresult"));
  await assertCanViewStudent(user, studentId);
  return NextResponse.json(await resultsForStudents([studentId], parsePaging(req)));
});
