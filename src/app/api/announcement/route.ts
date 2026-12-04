import { NextResponse } from "next/server";
import { EVERYONE, parsePaging, withAuth } from "@/lib/authz";
import { listAll } from "@/lib/queries";

export const GET = withAuth(EVERYONE, async (req) => {
  const result = await listAll("announcement", parsePaging(req));
  return NextResponse.json(result);
});
