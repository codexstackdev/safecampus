import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.SECRET_KEY);

type Role = "admin" | "reporter" | "security";

const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  reporter: "/reporter",
  security: "/security",
};

async function getRole(token?: string): Promise<Role | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const role = payload.role as Role;
    return role in ROLE_HOME ? role : null;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("tkn")?.value;
  const role = await getRole(token);

  if (!role) {
    if (pathname === "/") return NextResponse.next();
    const res = NextResponse.redirect(new URL("/", request.url));
    if (token) res.cookies.delete("tkn");
    return res;
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
  }

  for (const [r, home] of Object.entries(ROLE_HOME)) {
    if (pathname.startsWith(home) && r !== role) {
      return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};