import { NextResponse } from "next/server";
import { EVERYONE, canAccessChannel, forbidden, withAuth, HttpError } from "@/lib/authz";
import { pusherServer } from "@/lib/pusher-server";

/**
 * Pusher calls this when the browser subscribes to a `private-*` channel.
 * We only sign the subscription if the logged-in user belongs to it.
 */
export const POST = withAuth(EVERYONE, async (req, _ctx, user) => {
  const form = await req.formData();
  const socketId = form.get("socket_id");
  const channel = form.get("channel_name");

  if (typeof socketId !== "string" || typeof channel !== "string") {
    throw new HttpError(400, "socket_id and channel_name are required");
  }
  if (!(await canAccessChannel(user, channel))) throw forbidden();

  return NextResponse.json(pusherServer.authorizeChannel(socketId, channel));
});
