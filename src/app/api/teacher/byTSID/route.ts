import { NextResponse } from "next/server";
import {
  EVERYONE,
  assertCanViewStudent,
  parsePaging,
  requireObjectId,
  withAuth,
} from "@/lib/authz";
import { teachersForStudent } from "@/lib/queries";

// ?Steacher=<studentId> -> teachers of that student's class
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const studentId = requireObjectId(req.nextUrl.searchParams.get("Steacher"));
  await assertCanViewStudent(user, studentId);
  return NextResponse.json(await teachersForStudent(studentId, parsePaging(req)));
});
