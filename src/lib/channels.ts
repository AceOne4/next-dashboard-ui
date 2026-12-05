/**
 * Realtime channel names, and who they belong to. Pure functions (no DB),
 * so the rules are easy to unit-test.
 *
 *   private-direct-<idA>-<idB>        → a DM between two users
 *   private-group-<classId>           → a class group chat
 *   private-class-<classId>-<topic>   → class notifications
 *   private-message-<userId>          → one user's inbox
 */
export type ParsedChannel =
  | { kind: "direct"; userIds: [string, string] }
  | { kind: "class"; classId: string }
  | { kind: "inbox"; userId: string }
  | { kind: "unknown" };

const ID = "[a-f0-9]{24}";

export function parseChannel(channel: string): ParsedChannel {
  let match = channel.match(new RegExp(`^private-direct-(${ID})-(${ID})$`, "i"));
  if (match) return { kind: "direct", userIds: [match[1], match[2]] };

  match = channel.match(new RegExp(`^private-(?:group|class)-(${ID})(?:-[a-z]+)?$`, "i"));
  if (match) return { kind: "class", classId: match[1] };

  match = channel.match(new RegExp(`^private-message-(${ID})$`, "i"));
  if (match) return { kind: "inbox", userId: match[1] };

  return { kind: "unknown" };
}

export function directChannel(userA: string, userB: string) {
  const [a, b] = [userA, userB].sort();
  return `private-direct-${a}-${b}`;
}

export const groupChannel = (classId: string) => `private-group-${classId}`;
