import { NextResponse } from "next/server";
import { STAFF, parsePaging, requireObjectId, withAuth } from "@/lib/authz";
import { studentsForTeacher } from "@/lib/queries";

// ?Tstudent=<teacherId> -> students in that teacher's classes (staff only)
export const GET = withAuth(STAFF, async (req) => {
  const params = req.nextUrl.searchParams;
  // "Tstudnet" was the old (misspelled) key; accept both so old links still work.
  const teacherId = requireObjectId(params.get("Tstudent") ?? params.get("Tstudnet"));
  return NextResponse.json(await studentsForTeacher(teacherId, parsePaging(req)));
});
