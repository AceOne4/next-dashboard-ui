import { NextResponse } from "next/server";
import { EVERYONE, HttpError, requireObjectId, withAuth } from "@/lib/authz";
import { getTeacherById } from "@/lib/queries";

type Ctx = { params: { teacherId: string } };

export const GET = withAuth<Ctx>(EVERYONE, async (_req, { params }, user) => {
  const id = requireObjectId(params.teacherId);
  void user; // any logged-in user may view a teacher profile; passwords are never selected
  const record = await getTeacherById(id);
  if (!record) throw new HttpError(404, "Not found");
  return NextResponse.json(record);
});
