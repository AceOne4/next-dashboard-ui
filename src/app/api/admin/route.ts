import { NextResponse } from "next/server";
import { parsePaging, withAuth } from "@/lib/authz";
import { listAll } from "@/lib/queries";

export const GET = withAuth(["admin"], async (req) => {
  const result = await listAll("admin", parsePaging(req));
  return NextResponse.json(result);
});
