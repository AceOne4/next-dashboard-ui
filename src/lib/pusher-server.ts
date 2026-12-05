import PusherServer from "pusher";

/**
 * Server-side Pusher client. Holds the SECRET, so it must only ever be
 * imported from server code (server actions, route handlers).
 *
 * The secret is read from PUSHER_SECRET (no NEXT_PUBLIC_ prefix), so Next.js
 * never puts it in the browser bundle.
 */
export const pusherServer = new PusherServer({
  appId: process.env.PUSHER_APP_ID as string,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY as string,
  secret: process.env.PUSHER_SECRET as string,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER as string,
  useTLS: true,
});
