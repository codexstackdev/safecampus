import { createClient } from "@supabase/supabase-js";

export const PHOTO_BUCKET = process.env.SUPABASE_BUCKET ?? "incident-photo";

export const isStorageConfigured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

export const supabaseAdmin = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL as string,
    process.env.SUPABASE_SERVICE_ROLE_KEY as string,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

const SIGNED_FOR_SECONDS = 3600;
const cache = new Map<string, { url: string; expires: number }>();

export async function signPhotoPaths(paths: string[]) {
  const urls = new Map<string, string>();
  if (!isStorageConfigured() || paths.length === 0) return urls;

  const now = Date.now();
  const missing: string[] = [];
  for (const path of new Set(paths)) {
    const hit = cache.get(path);
    if (hit && hit.expires - now > 5 * 60 * 1000) urls.set(path, hit.url);
    else missing.push(path);
  }

  if (missing.length > 0) {
    const { data } = await supabaseAdmin()
      .storage.from(PHOTO_BUCKET)
      .createSignedUrls(missing, SIGNED_FOR_SECONDS);
    data?.forEach((item) => {
      if (item.signedUrl && item.path) {
        cache.set(item.path, {
          url: item.signedUrl,
          expires: now + SIGNED_FOR_SECONDS * 1000,
        });
        urls.set(item.path, item.signedUrl);
      }
    });
  }
  return urls;
}