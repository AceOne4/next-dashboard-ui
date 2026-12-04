import Pusher from "pusher-js";

/**
 * Browser-side Pusher client. Only uses the public key; no secrets here.
 *
 * `private-*` channels are authorized by /api/pusher/auth, which checks the
 * logged-in user's session before letting them subscribe.
 */
let client: Pusher | null = null;

export function getPusherClient(): Pusher {
  if (!client) {
    client = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY as string, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER as string,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
      },
    });
  }
  return client;
}
