import userModel from "@/models/userSchema";
import { connectDB } from "@/lib/connect";
import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { isValidObjectId } from "mongoose";

const secret = new TextEncoder().encode(process.env.SECRET_KEY);

const VERIFIED = "verified";
const UNVERIFIED = "unverified";

const ROLE_TO_DB: Record<string, string> = {
  administrator: "admin",
  admin: "admin",
  reporter: "reporter",
  security: "security",
};
const ROLE_TO_LABEL: Record<string, string> = {
  admin: "Administrator",
  reporter: "Reporter",
  security: "Security",
};

const EDITABLE_FIELDS = [
  "fullName",
  "email",
  "role",
  "phoneNumber",
  "status",
] as const;

type UserDoc = {
  _id: unknown;
  role: string;
  status?: string;
  [key: string]: unknown;
};


function serializeUser(u: UserDoc) {
  return {
    ...u,
    _id: String(u._id),
    role: ROLE_TO_LABEL[u.role] ?? u.role,
    status: u.status !== UNVERIFIED,
  };
}

async function verifyAdmin(req: NextRequest) {
  const token = req.cookies.get("tkn")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.role !== "admin") return null;
    return { id: payload.user as string };
  } catch {
    return null;
  }
}

const unauthorized = () =>
  NextResponse.json(
    { success: false, message: "Unauthorized" },
    { status: 401 },
  );

export async function GET(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) return unauthorized();

    const params = req.nextUrl.searchParams;
    const type = params.get("type") ?? "me";

    await connectDB();

    if (type === "me") {
      const user = await userModel.findById(admin.id).select("fullName role");
      if (!user)
        return NextResponse.json(
          { success: false, message: "User not found" },
          { status: 404 },
        );

      return NextResponse.json(
        { success: true, data: { fullName: user.fullName, role: user.role } },
        { status: 200 },
      );
    }

    if (type === "users") {
      const filter: Record<string, string | object> = {};

      const role = params.get("role");
      if (role) {
        const dbRole = ROLE_TO_DB[role.toLowerCase()];
        if (!dbRole)
          return NextResponse.json(
            { success: false, message: "Invalid role filter" },
            { status: 400 },
          );
        filter.role = dbRole;
      }

      const status = params.get("status");
      if (status === "active") filter.status = { $ne: UNVERIFIED };
      else if (status === "inactive") filter.status = UNVERIFIED;
      else if (status)
        return NextResponse.json(
          { success: false, message: "Invalid status filter" },
          { status: 400 },
        );

      const users = (await userModel
        .find(filter)
        .select("-password")
        .sort({ _id: -1 })
        .lean()) as unknown as UserDoc[];

      return NextResponse.json(
        { success: true, count: users.length, data: users.map(serializeUser) },
        { status: 200 },
      );
    }

    return NextResponse.json(
      { success: false, message: "Invalid type. Use 'me' or 'users'" },
      { status: 400 },
    );
  } catch (error) {
    const err = error instanceof Error ? error.message : "Server Unreachable";
    return NextResponse.json({ success: false, message: err }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await verifyAdmin(req);
    if (!admin) return unauthorized();

    const body = await req.json();
    const { id } = body;

    if (!id || !isValidObjectId(id))
      return NextResponse.json(
        { success: false, message: "Invalid user id" },
        { status: 400 },
      );

    const updates: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (body[field] !== undefined) updates[field] = body[field];
    }

    if (Object.keys(updates).length === 0)
      return NextResponse.json(
        { success: false, message: "No fields to update" },
        { status: 400 },
      );

    if (updates.role !== undefined) {
      const dbRole = ROLE_TO_DB[String(updates.role).toLowerCase()];
      if (!dbRole)
        return NextResponse.json(
          { success: false, message: "Invalid role" },
          { status: 400 },
        );
      updates.role = dbRole;
    }

    if (updates.status !== undefined) {
      if (typeof updates.status === "boolean") {
        updates.status = updates.status ? VERIFIED : UNVERIFIED;
      } else if (![VERIFIED, UNVERIFIED].includes(updates.status as string)) {
        return NextResponse.json(
          { success: false, message: "Invalid status" },
          { status: 400 },
        );
      }
    }

    if (updates.phoneNumber !== undefined)
      updates.phoneNumber = String(updates.phoneNumber).trim();

    if (id === admin.id) {
      if (updates.role && updates.role !== "admin")
        return NextResponse.json(
          { success: false, message: "You can't change your own role" },
          { status: 400 },
        );
      if (updates.status === UNVERIFIED)
        return NextResponse.json(
          { success: false, message: "You can't deactivate your own account" },
          { status: 400 },
        );
    }

    await connectDB();
    const updated = (await userModel
      .findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true },
      )
      .select("-password")
      .lean()) as unknown as UserDoc | null;

    if (!updated)
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );

    return NextResponse.json(
      {
        success: true,
        message: "User updated successfully",
        data: serializeUser(updated),
      },
      { status: 200 },
    );
  } catch (error) {
    const err = error instanceof Error ? error.message : "Server Unreachable";
    return NextResponse.json({ success: false, message: err }, { status: 500 });
  }
}