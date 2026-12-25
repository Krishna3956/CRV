import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { TrackMCPLogo } from "@/components/TrackMCPLogo";
import { OperatorConsole } from "@/components/repository/OperatorConsole";
import { checkOperator } from "@/lib/repository/operator-session";
import { getSupabaseAdmin } from "@/lib/repository/supabase";

/* The operator surface for the MCP directory. Everything here is resolved on
   the server from the dashboard session: an anonymous visitor sees the sign-in
   prompt, a signed-in account that is not the owner sees nothing at all, and
   only the owner's account gets the console. */

export const metadata: Metadata = pageMeta({
  title: "Remove a listing | TrackMCP",
  description: "Take a listing out of the MCP directory.",
  path: "/dashboard/operator",
  index: false,
});

export const dynamic = "force-dynamic";

type AuditRow = { id: string; tool_id: string; actor: string; action: string; reason: string; created_at: string };

async function recentRemovals(): Promise<Array<AuditRow & { repo_name: string | null }>> {
  const admin = getSupabaseAdmin();
  if (!admin) return [];
  try {
    const { data, error } = await admin
      .from("mcp_tool_listing_audits")
      .select("id, tool_id, actor, action, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(8);
    if (error || !data) return [];
    const rows = data as AuditRow[];
    const ids = [...new Set(rows.map((row) => row.tool_id))];
    if (!ids.length) return [];
    const { data: tools } = await admin.from("mcp_tools").select("id, repo_name").in("id", ids);
    const names = new Map((tools || []).map((tool: { id: string; repo_name: string | null }) => [tool.id, tool.repo_name]));
    return rows.map((row) => ({ ...row, repo_name: names.get(row.tool_id) ?? null }));
  } catch {
    return [];
  }
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex-1">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-[13px] text-muted hover:text-ink">
            <TrackMCPLogo asLink={false} />
          </Link>
          <Link href="/repository" className="text-[13px] text-muted hover:text-ink">
            Directory
          </Link>
        </div>
        {children}
      </div>
    </main>
  );
}

export default async function OperatorPage() {
  const session = await checkOperator();

  if (session.state === "anonymous") {
    return (
      <Shell>
        <div className="mt-10 rounded-2xl border border-line bg-white p-6">
          <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">Sign in to continue</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            Removing a listing needs the dashboard session it belongs to.
          </p>
          <Link
            href="/signin?next=/dashboard/operator"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-ink px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-black"
          >
            Sign in
          </Link>
        </div>
      </Shell>
    );
  }

  if (session.state === "signed_in_not_operator") {
    return (
      <Shell>
        <div className="mt-10 rounded-2xl border border-line bg-white p-6">
          <h1 className="text-[22px] font-medium tracking-[-0.02em] text-ink">This account cannot remove listings</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            You are signed in as {session.email}. Directory removals are limited to the site owner&apos;s account. If a listing
            of yours needs to come down, email support@trackmcp.com.
          </p>
        </div>
      </Shell>
    );
  }

  const removals = await recentRemovals();

  return (
    <Shell>
      <div className="mt-8">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Directory operator</h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
          Take a listing out of the directory without touching SQL.
        </p>
      </div>
      <div className="mt-6">
        <OperatorConsole operatorEmail={session.user.email} />
      </div>

      <div className="mt-8 rounded-2xl border border-line bg-white p-6">
        <h2 className="text-[16px] font-medium text-ink">Recent removals</h2>
        {removals.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted">No listing has been removed yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {removals.map((row) => (
              <li key={row.id} className="py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-ink">{row.repo_name || row.tool_id}</span>
                  <span className="text-[12px] text-faint">
                    {new Date(row.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-muted">
                  {row.action} by {row.actor}: {row.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Shell>
  );
}
