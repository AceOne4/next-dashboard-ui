import bcrypt from "bcryptjs";
import type { Model } from "mongoose";
import dbConnect from "@/lib/mongoDB";
import { Admin, Parent, Student, Teacher } from "@/models";
import type { UserRole } from "@/auth/auth.config";

const MODEL_BY_ROLE: Record<UserRole, Model<any>> = {
  admin: Admin,
  teacher: Teacher,
  student: Student,
  parent: Parent,
};

// A real bcrypt hash of a random string. Comparing against it when the user
// doesn't exist keeps response times similar, so attackers can't use timing
// to discover which emails are registered.
const DUMMY_HASH =
  "$2a$10$zj0WWupqFWpu18x1tshW1OH6.bwpbylWmnj3aZU4VFBZfH64gBjV2";

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Checks an email/password pair for the given role directly against MongoDB.
 * Returns the minimal user object for the session, or null on any failure.
 */
export async function verifyCredentials(
  email: string,
  password: string,
  role: UserRole
): Promise<{ id: string; role: UserRole; name?: string; email?: string } | null> {
  const model = MODEL_BY_ROLE[role];
  if (!model) return null;

  await dbConnect();

  // Case-insensitive exact match so "Admin1@AceSchool.io" and
  // "admin1@aceschool.io" are treated as the same account.
  const user = await model
    .findOne({ email: new RegExp(`^${escapeRegex(email.trim())}$`, "i") })
    .select("+password")
    .lean<{ _id: unknown; password?: string; name?: string; email?: string }>();

  const storedHash = user?.password ?? DUMMY_HASH;
  const passwordMatches = await bcrypt.compare(password, storedHash);

  if (!user || !user.password || !passwordMatches) return null;

  return {
    id: String(user._id),
    role,
    name: user.name,
    email: user.email,
  };
}
