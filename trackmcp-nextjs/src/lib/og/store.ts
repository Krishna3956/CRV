import { getSupabaseAdmin } from "@/lib/repository/supabase";

/* Rendered Open Graph images are the most expensive thing this origin does:
   satori and resvg cost roughly a second of CPU and tens of megabytes of native
   memory per image, and none of that shows up in the V8 heap.

   Next is willing to keep each render: the routes declare a `revalidate`, which
   should mean "render once and keep it". It does not hold here, because the app
   ships as a standalone server with no persistent incremental cache - that cache
   lives inside one instance and dies with it. Every restart, every deploy and
   every newly started instance renders cold again, which is exactly how a
   crawler walking the directory kept finding an empty cache and saturating the
   single vCPU.

   So the bytes are kept in object storage instead of in the process: one render
   per slug, ever, and every later request - from any instance - is a read. The
   bucket is public-read because the images are public assets; writes go through
   the service role key that the server already holds. */

const BUCKET = "og-images";

/** The same value next.config.ts sets for these paths, kept here so the route
 *  and the config cannot drift. A day rather than a year because the header
 *  cannot distinguish a real tool's image from the fallback a missing slug
 *  gets, and a new listing must not wear a generic preview for a year. */
export const OG_IMAGE_CACHE_CONTROL =
  "public, max-age=600, s-maxage=86400, stale-while-revalidate=86400";

export type StoredImage = { bytes: ArrayBuffer; contentType: string };

let bucketReady: Promise<boolean> | null = null;

/** Create the bucket on first use. Cheap and idempotent; a failure here only
 *  costs a render, never a request. */
function ensureBucket(): Promise<boolean> {
  if (!bucketReady) {
    bucketReady = (async () => {
      const client = getSupabaseAdmin();
      if (!client) return false;
      const existing = await client.storage.getBucket(BUCKET);
      if (!existing.error) return true;
      const created = await client.storage.createBucket(BUCKET, { public: true });
      return !created.error;
    })().catch(() => false);
  }
  return bucketReady;
}

/** Returns the stored image, or null when it has not been rendered yet (or when
 *  storage is unavailable, in which case the caller renders as before). */
export async function readOgImage(key: string): Promise<StoredImage | null> {
  const client = getSupabaseAdmin();
  if (!client) return null;
  try {
    const { data, error } = await client.storage.from(BUCKET).download(key);
    if (error || !data) return null;
    return { bytes: await data.arrayBuffer(), contentType: data.type || "image/png" };
  } catch {
    return null;
  }
}

/** Stores the rendered bytes. Never throws: a storage problem must not turn a
 *  working image request into an error response. */
export async function writeOgImage(key: string, bytes: ArrayBuffer, contentType: string): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) return;
  try {
    if (!(await ensureBucket())) return;
    const { error } = await client.storage.from(BUCKET).upload(key, new Blob([bytes], { type: contentType }), {
      contentType,
      upsert: true,
      cacheControl: "31536000",
    });
    if (error) return;
  } catch {
    /* best effort */
  }
}

/** Response for an image that is already rendered: identical bytes and headers
 *  whether they came from storage or from a render that just happened. */
export function ogImageResponse(bytes: ArrayBuffer, contentType: string): Response {
  return new Response(bytes, {
    headers: { "content-type": contentType, "cache-control": OG_IMAGE_CACHE_CONTROL },
  });
}
