import { NextResponse } from "next/server";
import { EVERYONE, canAccessChannel, forbidden, withAuth } from "@/lib/authz";
import { getMessagesByChannel } from "@/lib/queries";

// Message history for one channel. Sending goes through the `sendMessage`
// server action, which takes the sender from the session (not the request).
export const GET = withAuth(EVERYONE, async (req, _ctx, user) => {
  const channel = req.nextUrl.searchParams.get("channel") ?? "";
  if (!(await canAccessChannel(user, channel))) throw forbidden();
  return NextResponse.json(await getMessagesByChannel(channel));
});
