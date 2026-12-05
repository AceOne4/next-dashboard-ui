/**
 * Who may create / edit / delete each table.
 *
 * Pure data, safe to import on the client (to show or hide buttons) and on
 * the server (where it is actually enforced). The server additionally checks
 * *which* records a teacher may touch (see src/lib/crud/actions.ts).
 */

export const CRUD_TABLES = [
  "teacher",
  "student",
  "parent",
  "subject",
  "class",
  "lesson",
  "exam",
  "assignment",
  "result",
  "attendance",
  "event",
  "announcement",
] as const;

export type CrudTable = (typeof CRUD_TABLES)[number];
export type Role = "admin" | "teacher" | "student" | "parent";

/**
 * Teachers may manage these, but only for their own lessons and classes.
 * Everything else is admin-only.
 */
const TEACHER_TABLES: CrudTable[] = [
  "exam",
  "assignment",
  "result",
  "attendance",
  "event",
  "announcement",
];

export const isCrudTable = (value: string): value is CrudTable =>
  (CRUD_TABLES as readonly string[]).includes(value);

export function canManage(role: string | undefined | null, table: string): boolean {
  if (!role || !isCrudTable(table)) return false;
  if (role === "admin") return true;
  if (role === "teacher") return TEACHER_TABLES.includes(table);
  return false;
}
