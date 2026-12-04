import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { signInSchema } from "@/lib/zod";
import { verifyCredentials } from "@/lib/users";
import { authConfig } from "./auth.config";

export type { UserRole } from "./auth.config";

export const {
  auth,
  signIn,
  signOut,
  handlers: { GET, POST },
} = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
        role: {},
      },
      authorize: async (credentials) => {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password, role } = parsed.data;
        const user = await verifyCredentials(email, password, role);
        if (!user) return null; // wrong email, wrong password or wrong role

        return user;
      },
    }),
  ],
});
