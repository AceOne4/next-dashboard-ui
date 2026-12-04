import { NextResponse } from "next/server";
import { STAFF, parsePaging, withAuth } from "@/lib/authz";
import { listAll } from "@/lib/queries";

export const GET = withAuth(STAFF, async (req) => {
  const result = await listAll("teacher", parsePaging(req, 5));
  return NextResponse.json(result);
});
