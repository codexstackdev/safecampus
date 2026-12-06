import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import userModel from "@/models/userSchema";

const shape = (user: {
  _id: unknown;
  fullName: string;
  role: string;
  email: string;
  phoneNumber?: unknown;
}) => ({
  _id: String(user._id),
  fullName: user.fullName,
  role: user.role,
  email: user.email,
  phoneNumber: user.phoneNumber ? String(user.phoneNumber) : "",
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    await connectDB();
    const user = await userModel
      .findById(session.id)
      .select("fullName role email phoneNumber");
    if (!user) return fail("User not found", 404);

    return NextResponse.json({ success: true, data: shape(user) }, { status: 200 });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    const { phoneNumber } = await req.json();
    const phone = Number(String(phoneNumber ?? "").replace(/\D/g, ""));
    if (!phone) return fail("Invalid phone number");

    await connectDB();
    const user = await userModel
      .findByIdAndUpdate(session.id, { $set: { phoneNumber: phone } }, { new: true })
      .select("fullName role email phoneNumber");
    if (!user) return fail("User not found", 404);

    return NextResponse.json(
      { success: true, message: "Contact number updated", data: shape(user) },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}