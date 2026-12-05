import { describe, expect, it } from "vitest";
import { directChannel, groupChannel, parseChannel } from "@/lib/channels";

const A = "a".repeat(24);
const B = "b".repeat(24);
const C = "c".repeat(24);

describe("channel names", () => {
  it("builds the same DM channel whichever user starts it", () => {
    expect(directChannel(B, A)).toBe(directChannel(A, B));
    expect(directChannel(A, B)).toBe(`private-direct-${A}-${B}`);
  });

  it("parses each channel kind", () => {
    expect(parseChannel(directChannel(A, B))).toEqual({ kind: "direct", userIds: [A, B] });
    expect(parseChannel(groupChannel(C))).toEqual({ kind: "class", classId: C });
    expect(parseChannel(`private-class-${C}-announcement`)).toEqual({ kind: "class", classId: C });
    expect(parseChannel(`private-message-${A}`)).toEqual({ kind: "inbox", userId: A });
  });

  it("treats anything malformed as unknown (so access is denied)", () => {
    for (const name of [
      "",
      "general-announcement",
      `direct${A}-${B}`, // old, non-private format
      `private-direct-${A}`,
      `private-direct-${A}-${B}-${C}`,
      `private-message-${A}x`,
      `private-group-${A}-../../etc`,
      `private-message-notanid`,
    ]) {
      expect(parseChannel(name)).toEqual({ kind: "unknown" });
    }
  });
});
