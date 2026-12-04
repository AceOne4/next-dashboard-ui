import type { NextAuthConfig } from "next-auth";

export type UserRole = "admin" | "teacher" | "student" | "parent";
export const USER_ROLES: UserRole[] = ["admin", "teacher", "student", "parent"];

/**
 * Edge-safe Auth.js config.
 *
 * This file is imported by `middleware.ts`, which runs on the Edge runtime,
 * so it must NOT import Mongoose, bcrypt or anything else Node-only.
 * The Credentials provider (which talks to MongoDB) is added in `auth.ts`.
 */
export const authConfig = {
  providers: [],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = (token.role as string | undefined) ?? "";
      return session;
    },
  },
} satisfies NextAuthConfig;
