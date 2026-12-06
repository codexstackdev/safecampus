import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import userModel from "@/models/userSchema";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    await connectDB();
    const user = await userModel.findById(session.id).select("fullName role");
    if (!user) return fail("User not found", 404);

    return NextResponse.json(
      {
        success: true,
        data: { _id: String(user._id), fullName: user.fullName, role: user.role },
      },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}