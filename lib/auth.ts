import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const secret = new TextEncoder().encode(process.env.SECRET_KEY);

export type Role = "admin" | "reporter" | "security";

export async function getSession(req: NextRequest) {
  const token = req.cookies.get("tkn")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return { id: payload.user as string, role: payload.role as Role };
  } catch {
    return null;
  }
}

export const fail = (message: string, status = 400) =>
  NextResponse.json({ success: false, message }, { status });

export const serverError = (error: unknown) =>
  fail(error instanceof Error ? error.message : "Server Unreachable", 500);