import { NextResponse } from "next/server";
import { EVERYONE, HttpError, assertCanViewStudent, requireObjectId, withAuth } from "@/lib/authz";
import { getStudentById } from "@/lib/queries";

type Ctx = { params: { studentId: string } };

export const GET = withAuth<Ctx>(EVERYONE, async (_req, { params }, user) => {
  const id = requireObjectId(params.studentId);
  await assertCanViewStudent(user, id);
  const record = await getStudentById(id);
  if (!record) throw new HttpError(404, "Not found");
  return NextResponse.json(record);
});
