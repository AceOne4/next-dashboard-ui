import { NextResponse } from "next/server";
import { EVERYONE, HttpError, assertCanViewParent, requireObjectId, withAuth } from "@/lib/authz";
import { getParentById } from "@/lib/queries";

type Ctx = { params: { parentId: string } };

export const GET = withAuth<Ctx>(EVERYONE, async (_req, { params }, user) => {
  const id = requireObjectId(params.parentId);
  assertCanViewParent(user, id);
  const record = await getParentById(id);
  if (!record) throw new HttpError(404, "Not found");
  return NextResponse.json(record);
});
