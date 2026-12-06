import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import notificationModel from "@/models/notificationSchema";
import "@/models/userSchema";

const TYPES = ["Campus Safety Announcement", "Emergency Alert", "Weather Advisory"];
const PRIORITIES = ["Normal", "Urgent", "Critical"];
const AUDIENCES = ["all", "students", "faculty"];

type Row = {
  _id: unknown;
  title: string;
  message: string;
  type: string;
  priority: string;
  audience: string[];
  status: string;
  createdAt: Date;
  createdBy?: { fullName: string } | null;
};

const serialize = (n: Row) => ({
  _id: String(n._id),
  title: n.title,
  message: n.message,
  type: n.type,
  priority: n.priority,
  audience: n.audience,
  status: n.status,
  createdBy: n.createdBy?.fullName ?? "Unknown",
  createdAt: n.createdAt.toISOString(),
});


export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    await connectDB();
    const rows = (await notificationModel
      .find({ status: "sent" })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("createdBy", "fullName")
      .lean()) as unknown as Row[];

    return NextResponse.json(
      { success: true, count: rows.length, data: rows.map(serialize) },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}


export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);
    if (session.role === "reporter") return fail("Forbidden", 403);

    const { title, message, type, priority, audience, status } = await req.json();

    if (!title?.trim() || !message?.trim()) return fail("Title and message are required");
    if (title.trim().length > 80) return fail("Title is too long (80 characters max)");
    if (!TYPES.includes(type)) return fail("Invalid notification type");
    if (!PRIORITIES.includes(priority)) return fail("Invalid priority");
    if (
      !Array.isArray(audience) ||
      audience.length === 0 ||
      !audience.every((a: string) => AUDIENCES.includes(a))
    )
      return fail("Select at least one valid audience");
    if (status !== undefined && !["draft", "sent"].includes(status))
      return fail("Invalid status");

    await connectDB();
    const created = await notificationModel.create({
      title: title.trim(),
      message: message.trim(),
      type,
      priority,
      audience,
      status: status ?? "sent",
      createdBy: session.id,
    });

    const fresh = (await notificationModel
      .findById(created._id)
      .populate("createdBy", "fullName")
      .lean()) as unknown as Row;

    return NextResponse.json(
      {
        success: true,
        message: created.status === "draft" ? "Draft saved" : "Announcement sent",
        data: serialize(fresh),
      },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}