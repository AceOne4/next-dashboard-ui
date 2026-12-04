import { NextResponse } from "next/server";
import { STAFF, parsePaging, withAuth } from "@/lib/authz";
import { listAll } from "@/lib/queries";

export const GET = withAuth(STAFF, async (req) => {
  const result = await listAll("subject", parsePaging(req));
  return NextResponse.json(result);
});
