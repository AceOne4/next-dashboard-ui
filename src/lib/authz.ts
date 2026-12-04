/**
 * Authorization helpers for API routes, server actions and server pages.
 *
 * Rule of thumb: middleware.ts only checks that the user is logged in.
 * Every handler must still check *what* that user is allowed to see.
 */
import { NextRequest, NextResponse } from "next/server";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth/auth";
import type { UserRole } from "@/auth/auth.config";
import dbConnect from "@/lib/mongoDB";
import { Student } from "@/models";
import {
  classIdsForTeacher,
  getStudentClassId,
  studentIdsForParent,
} from "@/lib/queries";

export type SessionUser = { id: string; role: UserRole; name?: string | null };

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const forbidden = () => new HttpError(403, "Forbidden");

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.role) return null;
  return {
    id: session.user.id,
    role: session.user.role as UserRole,
    name: session.user.name,
  };
}

export async function requireUser(roles?: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Unauthorized");
  if (roles && !roles.includes(user.role)) throw forbidden();
  return user;
}

/**
 * For server pages: run permission checks, sending unauthenticated users to
 * /login and showing a 404 (rather than leaking that the record exists) when
 * the user isn't allowed to see it.
 */
export async function guardPage<T>(check: () => Promise<T> | T): Promise<T> {
  try {
    return await check();
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 401) redirect("/login");
      notFound();
    }
    throw error;
  }
}

/** Staff can browse school-wide lists. */
export const STAFF: UserRole[] = ["admin", "teacher"];
export const EVERYONE: UserRole[] = ["admin", "teacher", "student", "parent"];

type Handler<C> = (
  req: NextRequest,
  ctx: C,
  user: SessionUser
) => Promise<Response>;

/**
 * Wraps a route handler: checks the session and role, and turns thrown
 * HttpErrors (or anything else) into a JSON error response.
 */
export function withAuth<C = unknown>(roles: UserRole[], handler: Handler<C>) {
  return async (req: NextRequest, ctx: C) => {
    try {
      const user = await requireUser(roles);
      return await handler(req, ctx, user);
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      // Next.js uses thrown errors with a `digest` for control flow
      // (dynamic rendering, redirect, notFound). Never swallow those.
      if (typeof (error as { digest?: unknown })?.digest === "string") throw error;
      console.error(`[api] ${req.method} ${req.nextUrl.pathname} failed:`, error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

/** Reads ?page= into limit/skip. No page → everything (capped). */
export function parsePaging(req: NextRequest, perPage = 10) {
  const raw = req.nextUrl.searchParams.get("page");
  const page = raw ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isFinite(page) || page < 1) return { limit: 1000, skip: 0 };
  return { limit: perPage, skip: (page - 1) * perPage };
}

const isObjectId = (value: string | null | undefined): value is string =>
  !!value && /^[a-f0-9]{24}$/i.test(value);

export function requireObjectId(value: string | null | undefined): string {
  if (!isObjectId(value)) throw new HttpError(400, "Invalid id");
  return value;
}

// ---------------------------------------------------------------------------
// Ownership checks
// ---------------------------------------------------------------------------

/** Student ids whose personal data this user may read. `null` = all (staff). */
export async function visibleStudentIds(user: SessionUser): Promise<string[] | null> {
  switch (user.role) {
    case "admin":
    case "teacher":
      return null;
    case "student":
      return [user.id];
    case "parent":
      return studentIdsForParent(user.id);
    default:
      return [];
  }
}

export async function assertCanViewStudent(user: SessionUser, studentId: string) {
  const visible = await visibleStudentIds(user);
  if (visible !== null && !visible.includes(studentId)) throw forbidden();
}

export function assertCanViewParent(user: SessionUser, parentId: string) {
  if (STAFF.includes(user.role)) return;
  if (user.role === "parent" && user.id === parentId) return;
  throw forbidden();
}

/** Teacher-scoped lists (a teacher's lessons, students, ...) are staff-only. */
export function assertStaff(user: SessionUser) {
  if (!STAFF.includes(user.role)) throw forbidden();
}

export async function isMemberOfClass(user: SessionUser, classId: string) {
  if (!isObjectId(classId)) return false;
  switch (user.role) {
    case "admin":
      return true;
    case "teacher":
      return (await classIdsForTeacher(user.id)).includes(classId);
    case "student":
      return (await getStudentClassId(user.id)) === classId;
    case "parent": {
      const children = await studentIdsForParent(user.id);
      await dbConnect();
      return !!(await Student.exists({ _id: { $in: children }, class: classId }));
    }
    default:
      return false;
  }
}

/**
 * Who may subscribe to / read / post on a realtime channel.
 *
 *   private-direct-<idA>-<idB>        → only the two participants
 *   private-group-<classId>           → members of that class
 *   private-class-<classId>-<topic>   → members of that class
 *   private-message-<userId>          → only that user
 */
export async function canAccessChannel(user: SessionUser, channel: string) {
  let match = channel.match(/^private-direct-([a-f0-9]{24})-([a-f0-9]{24})$/i);
  if (match) return match[1] === user.id || match[2] === user.id;

  match = channel.match(/^private-(?:group|class)-([a-f0-9]{24})(?:-[a-z]+)?$/i);
  if (match) return isMemberOfClass(user, match[1]);

  match = channel.match(/^private-message-([a-f0-9]{24})$/i);
  if (match) return match[1] === user.id;

  return false;
}
