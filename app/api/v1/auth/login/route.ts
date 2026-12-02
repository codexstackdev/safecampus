import { connectDB } from "@/lib/connect";
import userModel from "@/models/userSchema";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();
  try {
    if (!email || !password)
      return NextResponse.json(
        { success: false, message: "Invalid parameters" },
        { status: 400 },
      );
    await connectDB();
    const user = await userModel.findOne({ email });
    if (!user)
      return NextResponse.json(
        { success: false, message: "User doesn't exist" },
        { status: 400 },
      );
    const verifyPassword = await bcrypt.compare(password, user.password);
    if (!verifyPassword)
      return NextResponse.json(
        { success: false, message: "Invalid password" },
        { status: 400 },
      );
    if (user.status === "unverified")
      return NextResponse.json(
        { success: false, message: "Awaiting admin approval" },
        { status: 400 },
      );
    const token = jwt.sign(
      { user: user._id, role: user.role },
      process.env.SECRET_KEY as string,
      { expiresIn: "1d" },
    );
    const response = NextResponse.json(
      { success: true, message: "Logged in successfully", role: user.role },
      { status: 200 },
    );
    response.cookies.set({
      name: "tkn",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (error) {
    const err = error instanceof Error ? error.message : "Server Unreachable";
    return NextResponse.json({ success: false, message: err }, { status: 500 });
  }
}
