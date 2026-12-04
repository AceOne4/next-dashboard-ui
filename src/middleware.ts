import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig, USER_ROLES } from "./auth/auth.config";

// Edge-safe auth instance (no database access here).
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;

  // API: answer with JSON, never redirect. Per-route role checks live in the
  // route handlers (see src/lib/authz.ts); this is the first line of defence.
  if (pathname.startsWith("/api/")) {
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (!user) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Role home pages: /admin, /teacher, /student, /parent.
  // Users may only open their own one.
  const firstSegment = pathname.split("/")[1];
  if (
    USER_ROLES.includes(firstSegment as (typeof USER_ROLES)[number]) &&
    firstSegment !== user.role
  ) {
    return NextResponse.redirect(new URL(`/${user.role}`, req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/admin/:path*",
    "/teacher/:path*",
    "/student/:path*",
    "/parent/:path*",
    "/list/:path*",
    // every API route except the Auth.js endpoints themselves
    "/api/((?!auth/).*)",
  ],
};
