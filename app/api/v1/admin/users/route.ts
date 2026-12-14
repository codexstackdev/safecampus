import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import userModel from "@/models/userSchema";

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


export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session || session.role !== "admin") return fail("Unauthorized", 401);

    const { fullName, email, password, role, phoneNumber } = await req.json();

    if (!fullName?.trim() || !email?.trim() || !password || !role || !phoneNumber)
      return fail("Invalid parameters");
    if (String(password).length < 8)
      return fail("Password must be at least 8 characters");

    const dbRole = ROLE_TO_DB[String(role).toLowerCase()];
    if (!dbRole) return fail("Invalid role");


    const phone = Number(String(phoneNumber).replace(/\D/g, ""));
    if (!phone) return fail("Invalid phone number");

    await connectDB();

    const cleanEmail = String(email).trim().toLowerCase();
    if (await userModel.findOne({ email: cleanEmail }))
      return fail("Email already in use");

    const user = await userModel.create({
      fullName: fullName.trim(),
      email: cleanEmail,
      password: await bcrypt.hash(password, 10),
      role: dbRole,
      phoneNumber: phone,
      status: "verified",
    });

    return NextResponse.json(
      {
        success: true,
        message: "User created successfully",
        data: {
          _id: String(user._id),
          fullName: user.fullName,
          email: user.email,
          role: ROLE_TO_LABEL[user.role] ?? user.role,
          phoneNumber: user.phoneNumber,
          status: true,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}