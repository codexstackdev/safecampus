import categoryModel from "@/models/categoriesSchema";
import { connectDB } from "@/lib/connect";
import { getSession, fail, serverError } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";

const LABELS = ["concern", "accident", "disaster"];
const STATUSES = ["active", "inactive"];


function normalizeStatus(value: unknown) {
  if (typeof value === "boolean") return value ? "active" : "inactive";
  if (typeof value === "string" && STATUSES.includes(value)) return value;
  return null;
}


export async function GET(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);

    await connectDB();
    const filter = session.role === "admin" ? {} : { status: "active" };
    const categories = await categoryModel
      .find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      { success: true, count: categories.length, data: categories },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}


export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session || session.role !== "admin") return fail("Unauthorized", 401);

    const { categoryName, description, label, status } = await req.json();

    if (!categoryName?.trim() || !description?.trim() || !label)
      return fail("Invalid parameters");

    if (!LABELS.includes(label)) return fail("Invalid label");

    let dbStatus = "inactive";
    if (status !== undefined) {
      const normalized = normalizeStatus(status);
      if (!normalized) return fail("Invalid status");
      dbStatus = normalized;
    }

    await connectDB();

    const escaped = categoryName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exists = await categoryModel.findOne({
      categoryName: { $regex: `^${escaped}$`, $options: "i" },
    });
    if (exists) return fail("Category already exists");

    const created = await categoryModel.create({
      categoryName: categoryName.trim(),
      description: description.trim(),
      label,
      status: dbStatus,
      createdBy: session.id,
    });

    return NextResponse.json(
      { success: true, message: "Category created successfully", data: created },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session || session.role !== "admin") return fail("Unauthorized", 401);

    const body = await req.json();
    const { id } = body;

    if (!id || !isValidObjectId(id)) return fail("Invalid category id");

    const updates: Record<string, string> = {};

    if (body.categoryName !== undefined) {
      if (!String(body.categoryName).trim()) return fail("Name can't be empty");
      updates.categoryName = String(body.categoryName).trim();
    }
    if (body.description !== undefined) {
      if (!String(body.description).trim())
        return fail("Description can't be empty");
      updates.description = String(body.description).trim();
    }
    if (body.label !== undefined) {
      if (!LABELS.includes(body.label)) return fail("Invalid label");
      updates.label = body.label;
    }
    if (body.status !== undefined) {
      const normalized = normalizeStatus(body.status);
      if (!normalized) return fail("Invalid status");
      updates.status = normalized;
    }

    if (Object.keys(updates).length === 0) return fail("No fields to update");

    await connectDB();

    if (updates.categoryName) {
      const escaped = updates.categoryName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const duplicate = await categoryModel.findOne({
        _id: { $ne: id },
        categoryName: { $regex: `^${escaped}$`, $options: "i" },
      });
      if (duplicate) return fail("Another category already uses that name");
    }

    const updated = await categoryModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!updated) return fail("Category not found", 404);

    return NextResponse.json(
      { success: true, message: "Category updated successfully", data: updated },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session || session.role !== "admin") return fail("Unauthorized", 401);

    const id = req.nextUrl.searchParams.get("id");
    if (!id || !isValidObjectId(id)) return fail("Invalid category id");

    await connectDB();
    const deleted = await categoryModel.findByIdAndDelete(id);
    if (!deleted) return fail("Category not found", 404);

    return NextResponse.json(
      { success: true, message: "Category deleted successfully" },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}