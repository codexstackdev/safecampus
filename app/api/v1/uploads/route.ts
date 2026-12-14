// FILE PATH: app/api/v1/uploads/route.ts
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getSession, fail, serverError } from "@/lib/auth";
import {
  PHOTO_BUCKET,
  isStorageConfigured,
  supabaseAdmin,
} from "@/lib/supabaseAdmin";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// POST /api/v1/uploads
// body: { fileName, contentType, size }
// -> { bucket, path, token }. The browser then uploads the file straight to
//    Supabase with that token, so big photos never pass through this server.
export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) return fail("Unauthorized", 401);
    if (!isStorageConfigured()) return fail("Photo storage is not configured", 500);

    const { contentType, size } = await req.json();

    const extension = EXTENSIONS[String(contentType)];
    if (!extension) return fail("Only JPG, PNG or WebP images are allowed");
    if (typeof size !== "number" || size <= 0 || size > MAX_BYTES)
      return fail("The photo must be 10 MB or smaller");

    // every user only writes inside their own folder
    const path = `${session.id}/${Date.now()}-${randomUUID()}.${extension}`;

    const { data, error } = await supabaseAdmin()
      .storage.from(PHOTO_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !data) return fail(error?.message ?? "Could not start the upload", 500);

    return NextResponse.json(
      { success: true, data: { bucket: PHOTO_BUCKET, path: data.path, token: data.token } },
      { status: 200 },
    );
  } catch (error) {
    return serverError(error);
  }
}