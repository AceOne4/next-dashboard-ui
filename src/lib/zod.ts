import { object, string, z } from "zod";

// Use Zod's enum method to define roles
export const signInSchema = object({
  email: string({ required_error: "Email is required" })
    .min(1, "Email is required")
    .email("Invalid email"),

  password: string({ required_error: "Password is required" })
    .min(8, "Password must be more than 8 characters")
    .max(32, "Password must be less than 32 characters"),
  // .regex(
  //   /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).+$/,
  //   "Password must contain at least one uppercase letter, one lowercase letter, and one special character"
  // ),

  role: z.enum(["teacher", "student", "parent", "admin"], {
    required_error: "Role is required",
  }),
});
// Form schemas for create/update live in src/lib/crud/schemas.ts.
