import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import incidentModel from "@/models/incidentSchema";
import categoryModel from "@/models/categoriesSchema";
import userModel from "@/models/userSchema";
import { CAMPUS_BUILDINGS } from "@/lib/campus";
import { signPhotoPaths } from "@/lib/supabaseAdmin";

const STATUSES = ["reported", "acknowledged", "responding", "resolved"];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const manilaDate = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

const populate = [
  { path: "category", select: "categoryName" },
  { path: "reporter", select: "fullName phoneNumber" },
  { path: "assignedTo", select: "fullName" },
  { path: "updates.author", select: "fullName" },
];

type Row = {
  _id: unknown;
  emergencyId: string;
  location: string;
  description: string;
  status: string;
  createdAt: Date;
  resolvedAt?: Date | null;
  buildingId?: number | null;
  photoPath?: string | null;
  category?: { _id: unknown; categoryName: string } | null;
  reporter?: { _id: unknown; fullName: string; phoneNumber?: unknown } | null;
  assignedTo?: { _id: unknown; fullName: string } | null;
  updates?: {
    message: string;
    createdAt: Date;
    author?: { fullName: string } | null;
  }[];
};

function serialize(i: Row, photoUrls?: Map<string, string>) {
  return {
    _id: String(i._id),
    id: i.emergencyId,
    category: i.category?.categoryName ?? "Unknown",
    categoryId: i.category ? String(i.category._id) : null,
    location: i.location,
    description: i.description,
    reporter: i.reporter?.fullName ?? "Unknown",
    reporterPhone: i.reporter?.phoneNumber ? String(i.reporter.phoneNumber) : "",
    status: cap(i.status),
    assignedTo: i.assignedTo
      ? { _id: String(i.assignedTo._id), fullName: i.assignedTo.fullName }
      : null,
    createdAt: i.createdAt.toISOString(),
    resolvedAt: i.resolvedAt ? i.resolvedAt.toISOString() : null,
    buildingId: i.buildingId ?? null,
    photoUrl: i.photoPath ? (photoUrls?.get(i.photoPath) ?? null) : null,
    date: manilaDate(i.createdAt),
    updates: (i.updates ?? [])
      .map((u) => ({
        message: u.message,
        author: u.author?.fullName ?? "System",
        createdAt: u.createdAt.toISOString(),
      }))
      .reverse(),
  };
}


export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    await connectDB();
    const filter = session.role === "reporter" ? { reporter: session.id } : {};
    const rows = (await incidentModel
      .find(filter)
      .sort({ createdAt: -1 })
      .populate(populate)
      .lean()) as unknown as Row[];

    const urls = await signPhotoPaths(
      rows.flatMap((row) => (row.photoPath ? [row.photoPath] : [])),
    );

    return NextResponse.json(
      { success: true, count: rows.length, data: rows.map((row) => serialize(row, urls)) },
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

    const { categoryId, location, description, buildingId, photoPath } =
      await req.json();
    if (!categoryId || !isValidObjectId(categoryId) || !location?.trim() || !description?.trim())
      return fail("Invalid parameters");

    if (
      buildingId !== undefined &&
      buildingId !== null &&
      !CAMPUS_BUILDINGS.some((b) => b.id === Number(buildingId))
    )
      return fail("Invalid building");

    if (
      photoPath &&
      !(
        typeof photoPath === "string" &&
        photoPath.startsWith(`${session.id}/`) &&
        /^[\w-]+\/[\w.-]+\.(jpg|png|webp)$/.test(photoPath)
      )
    )
      return fail("Invalid photo");

    await connectDB();

    const category = await categoryModel.findById(categoryId);
    if (!category) return fail("Category not found", 404);
    if (category.status !== "active") return fail("Category is inactive");

    const year = new Date().getFullYear();
    const base = await incidentModel.countDocuments({
      emergencyId: new RegExp(`^EMG-${year}-`),
    });

    let created = null;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      try {
        created = await incidentModel.create({
          emergencyId: `EMG-${year}-${1001 + base + attempt}`,
          category: categoryId,
          location: location.trim(),
          description: description.trim(),
          buildingId: buildingId ? Number(buildingId) : undefined,
          photoPath: photoPath || undefined,
          reporter: session.id,
          updates: [{ message: "Report received", author: session.id }],
        });
      } catch (e) {
        if ((e as { code?: number }).code !== 11000) throw e;
      }
    }
    if (!created) return fail("Could not generate an emergency ID, try again", 500);

    const fresh = (await incidentModel
      .findById(created._id)
      .populate(populate)
      .lean()) as unknown as Row;

    return NextResponse.json(
      { success: true, message: "Emergency reported", data: serialize(fresh, await signPhotoPaths(fresh.photoPath ? [fresh.photoPath] : [])) },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);
    if (session.role === "reporter") return fail("Forbidden", 403);

    const { id, status, assignedTo, update, buildingId } = await req.json();
    if (!id || !isValidObjectId(id)) return fail("Invalid incident id");

    await connectDB();
    const incident = await incidentModel.findById(id);
    if (!incident) return fail("Incident not found", 404);

    const logs: string[] = [];

    if (status !== undefined) {
      const next = String(status).toLowerCase();
      if (!STATUSES.includes(next)) return fail("Invalid status");
      if (next !== incident.status) {
        incident.status = next;
        if (next !== "reported" && !incident.acknowledgedAt)
          incident.acknowledgedAt = new Date();
        incident.resolvedAt = next === "resolved" ? new Date() : undefined;
        logs.push(`Status changed to ${cap(next)}`);
      }
    }

    if (assignedTo !== undefined) {
      if (assignedTo === null) {
        incident.assignedTo = null;
        logs.push("Responder unassigned");
      } else {
        if (!isValidObjectId(assignedTo)) return fail("Invalid responder id");
        const responder = await userModel.findById(assignedTo).select("fullName role");
        if (!responder || responder.role !== "security")
          return fail("Responder must be a security user");
        incident.assignedTo = responder._id;
        logs.push(`Assigned to ${responder.fullName}`);
      }
    }

    if (buildingId !== undefined) {
      if (buildingId === null) {
        incident.buildingId = undefined;
        logs.push("Map pin removed");
      } else {
        const building = CAMPUS_BUILDINGS.find((b) => b.id === Number(buildingId));
        if (!building) return fail("Invalid building");
        if (incident.buildingId !== building.id) {
          incident.buildingId = building.id;
          logs.push(`Pinned to building ${building.id}: ${building.name}`);
        }
      }
    }

    if (typeof update === "string" && update.trim()) logs.push(update.trim());

    if (logs.length === 0) return fail("No changes");

    for (const message of logs)
      incident.updates.push({ message, author: session.id });

    await incident.save();

    const fresh = (await incidentModel
      .findById(id)
      .populate(populate)
      .lean()) as unknown as Row;

    return NextResponse.json(
      { success: true, message: "Incident updated", data: serialize(fresh, await signPhotoPaths(fresh.photoPath ? [fresh.photoPath] : [])) },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}