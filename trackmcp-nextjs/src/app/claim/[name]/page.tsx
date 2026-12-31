import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { PageFrame } from "@/components/PageFrame";
import { ClaimPanel } from "@/components/repository/ClaimPanel";
import { getSupabaseServer } from "@/lib/auth/supabase-server";
import { badgeSnippet, getClaimState } from "@/lib/repository/claims";
import { cleanToolSlugParam } from "@/lib/repository/tool-slug-param";
import { toolSlug } from "@/lib/repository/types";
import { pageMeta } from "@/lib/seo";

/* Claim page. Never indexed: it is a private step for one owner, and the
   listing page already carries the public content. */

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta({
  title: "Claim your MCP listing | TrackMCP",
  description: "Confirm you own an MCP server listed on TrackMCP and put the badge in your README.",
  path: "/claim",
  index: false,
});

export default async function ClaimPage({ params }: { params: Promise<{ name: string }> }) {
  const { name: rawName } = await params;
  const slug = cleanToolSlugParam(rawName);
  const state = await getClaimState(slug, null);
  if (!state) notFound();

  let userId: string | null = null;
  try {
    const auth = await getSupabaseServer();
    const { data } = await auth.auth.getUser();
    userId = data.user?.id ?? null;
  } catch {
    userId = null;
  }

  const own = await getClaimState(slug, userId);
  if (!own) notFound();

  const canonical = toolSlug(own.githubUrl, own.repoName);
  const toolUrl = `https://trackmcp.com/tool/${encodeURIComponent(canonical)}`;
  const badgeUrl = `https://trackmcp.com/badge/${encodeURIComponent(canonical)}.svg`;

  return (
    <>
      <Nav />
      <main className="flex-1">
        <PageFrame>
          <div className="mx-auto max-w-2xl px-6 py-12">
            <p className="text-[13px] font-medium uppercase tracking-wide text-muted">Claim a listing</p>
            <h1 className="mt-2 text-[30px] font-medium tracking-[-0.02em] text-ink sm:text-[34px]">{own.repoName}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              Claiming connects this listing to you, so you can correct it, see its usage, and show a badge on the
              repository.
            </p>
            <div className="mt-8 border-t border-line pt-8">
              <ClaimPanel
                slug={canonical}
                repoName={own.repoName}
                repoOwner={own.repoOwner}
                signedIn={Boolean(userId)}
                claimed={own.claimed}
                claimedByMe={own.claimedByMe}
                badgeMarkdown={badgeSnippet(canonical, own.repoName)}
                badgeUrl={badgeUrl}
                toolUrl={toolUrl}
                signInHref={`/signin?next=${encodeURIComponent(`/claim/${canonical}`)}`}
              />
            </div>
          </div>
        </PageFrame>
      </main>
      <Footer />
    </>
  );
}
