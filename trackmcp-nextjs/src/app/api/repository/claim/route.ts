import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/auth/supabase-server";
import { claimCodeFor, claimTool, findToolForClaim, githubLoginFromMetadata } from "@/lib/repository/claims";
import { toolSlug } from "@/lib/repository/types";

/* Claim a directory listing.

   The body carries only the slug. Identity comes from the session, never from
   the body, so a caller cannot claim a repository by asserting an email. */

const MAX_BODY_BYTES = 4096;

export async function POST(request: Request) {
  const auth = await getSupabaseServer();
  const { data: userData, error: userError } = await auth.auth.getUser();
  const user = userError ? null : userData.user;
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  let slug = "";
  try {
    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_BODY_BYTES) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    const body: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    const input = body as Record<string, unknown>;
    slug = typeof input.slug === "string" ? input.slug.trim().slice(0, 200) : "";
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!slug) return NextResponse.json({ error: "A listing is required." }, { status: 400 });

  const tool = await findToolForClaim(slug);
  if (!tool) return NextResponse.json({ error: "That listing does not exist." }, { status: 404 });

  const githubLogin = githubLoginFromMetadata(user.user_metadata);
  const result = await claimTool({
    slug,
    userId: user.id,
    githubLogin,
    code: claimCodeFor(tool.id, user.id),
  });

  if (result.ok) {
    // The claim has to show on the listing the moment it is made: the page and
    // the row behind it are both cached, so neither would notice otherwise.
    const canonicalSlug = toolSlug(tool.github_url, tool.repo_name ?? "tool");
    revalidatePath(`/tool/${encodeURIComponent(canonicalSlug)}`, "page");
    revalidatePath("/tool/[name]", "page");
    revalidateTag("repository-tools", { expire: 0 });
    return NextResponse.json({ claimed: true, method: result.method });
  }

  if (result.reason === "already_claimed") {
    return NextResponse.json({ error: "This listing is already claimed by another account." }, { status: 409 });
  }
  if (result.reason === "proof_required") {
    return NextResponse.json(
      {
        error: "We could not confirm you own this repository yet.",
        proof_required: true,
        claim_code: claimCodeFor(tool.id, user.id),
      },
      { status: 422 },
    );
  }
  if (result.reason === "not_configured") {
    return NextResponse.json({ error: "Claims are not configured yet." }, { status: 503 });
  }
  return NextResponse.json({ error: "That listing does not exist." }, { status: 404 });
}
