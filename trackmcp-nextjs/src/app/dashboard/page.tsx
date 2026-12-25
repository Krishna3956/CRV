"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

// A dashboard read must always end in something a person can act on. A proxy or
// edge error page is HTML, and parsing it as JSON threw "Unexpected token '<'"
// at the user; a request that never settles left the panel spinning forever.
const DASHBOARD_TIMEOUT_MS = 20_000;
async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, { ...(init ?? {}), signal: AbortSignal.timeout(DASHBOARD_TIMEOUT_MS) });
}
async function readApiJson<T>(response: Response, fallback: string): Promise<T> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(response.ok
      ? `${fallback} The server sent a response this page could not read.`
      : `${fallback} The server returned ${response.status}. Try again in a moment.`);
  }
  return (await response.json()) as T;
}
import { Loader2, RefreshCw } from "lucide-react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { DashboardApp } from "@/components/dashboard/DashboardApp";
import { TrackMCPLogo } from "@/components/TrackMCPLogo";
import { getSupabaseBrowser } from "@/lib/auth/supabase-browser";
import type { Analytics, ToolQualityResponse } from "@/lib/telemetry/analytics-types";
import { trackActivationEvent } from "@/lib/marketing-analytics";

type Workspace = { id: string; name: string; slug: string };
type Key = { id: string; name: string; key_prefix: string; revoked_at: string | null; created_at: string; service_scope?: string | null; environment_scope?: string | null };
type KeyCreationOptions = { serviceScope?: string; environmentScope?: string };
type Account = { workspace: Workspace | null; workspaces: Workspace[]; keys: Key[] };
const LOCAL_DASHBOARD_BYPASS = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_LOCAL_DASHBOARD_BYPASS === "true";
const AUTH_HYDRATION_TIMEOUT_MS = 10_000;
function userDisplayName(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null) {
  const metadata = user?.user_metadata || {};
  const fullName = typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
  const firstName = typeof metadata.first_name === "string" ? metadata.first_name.trim() : "";
  const lastName = typeof metadata.last_name === "string" ? metadata.last_name.trim() : "";
  return fullName || [firstName, lastName].filter(Boolean).join(" ") || user?.email || "";
}

export function DashboardPageContent({ initialView = "overview" }: { initialView?: "overview" | "traces" }) {
  const [email, setEmail] = useState<string | null>(LOCAL_DASHBOARD_BYPASS ? "demo@trackmcp.local" : null);
  const [displayName, setDisplayName] = useState(LOCAL_DASHBOARD_BYPASS ? "Demo user" : "");
  const [workspace, setWorkspace] = useState<Workspace | null>(LOCAL_DASHBOARD_BYPASS ? { id: "local-demo", name: "Local demo workspace", slug: "local-demo" } : null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>(LOCAL_DASHBOARD_BYPASS ? [{ id: "local-demo", name: "Local demo workspace", slug: "local-demo" }] : []);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(LOCAL_DASHBOARD_BYPASS ? "local-demo" : null);
  const [keys, setKeys] = useState<Key[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [toolQuality, setToolQuality] = useState<ToolQualityResponse | null>(null);
  const [newKey, setNewKey] = useState("");
  const [loading, setLoading] = useState(!LOCAL_DASHBOARD_BYPASS);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loadPhase, setLoadPhase] = useState<"auth" | "workspace">("auth");
  const [retryToken, setRetryToken] = useState(0);
  const [slowLoad, setSlowLoad] = useState(false);
  const [dataPending, setDataPending] = useState(false);
  const autoProvisionAttempted = useRef(false);

  const loadAccount = useCallback(async (workspaceId?: string): Promise<Account> => {
    const query = workspaceId ? `?workspace_id=${encodeURIComponent(workspaceId)}` : "";
    const response = await apiFetch(`/api/v1/account/workspace${query}`, { cache: "no-store" });
    const body = await readApiJson<Account & { error?: string }>(response, "Could not load your workspace.");
    if (!response.ok) {
      const error = new Error(body.error || "Could not load your workspace.") as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    setWorkspace(body.workspace); setWorkspaces(Array.isArray(body.workspaces) ? body.workspaces : body.workspace ? [body.workspace] : []); setKeys(body.keys || []);
    return body;
  }, []);
  const loadAnalytics = useCallback(async (days = "30", workspaceId?: string) => {
    setDataPending(true);
    try {
      trackActivationEvent("first_event_check_started", { data_mode: "my" });
      const custom = days.match(/^custom:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/);
      const rangeQuery = custom ? `from=${custom[1]}&to=${custom[2]}` : `days=${encodeURIComponent(days)}`;
      const scope = workspaceId ? `&workspace_id=${encodeURIComponent(workspaceId)}` : "";
      const response = await apiFetch(`/api/v1/analytics?${rangeQuery}${scope}`, { cache: "no-store" });
      const body = await readApiJson<Analytics & { error?: string }>(response, "Could not load analytics.");
      if (!response.ok) {
        trackActivationEvent("first_event_check_result", {
          result: response.status === 401 || response.status === 403 ? "unauthorized" : "retryable_error",
        });
        throw new Error(body.error || "Could not load analytics.");
      }
      setAnalytics(body);
      trackActivationEvent("first_event_check_result", { result: body.total_events > 0 ? "event_found" : "no_event" });
      if (body.total_events > 0) trackActivationEvent("first_telemetry_seen", { event_count: body.total_events });
      return body as Analytics;
    } finally {
      setDataPending(false);
    }
  }, []);
  const loadToolQuality = useCallback(async (days = "30", workspaceId?: string) => {
    const custom = days.match(/^custom:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/);
    const rangeQuery = custom ? `from=${custom[1]}&to=${custom[2]}` : `days=${encodeURIComponent(days)}`;
    const scope = workspaceId ? `&workspace_id=${encodeURIComponent(workspaceId)}` : "";
    const response = await apiFetch(`/api/v1/tool-quality?${rangeQuery}${scope}`, { cache: "no-store" });
    const body = await readApiJson<ToolQualityResponse & { error?: string }>(response, "Could not load tool-quality analytics.");
    if (!response.ok) throw new Error(body.error || "Could not load tool-quality analytics.");
    setToolQuality(body);
  }, []);
  const createWorkspace = useCallback(async () => {
    setWorking(true); setError("");
    try {
      const response = await fetch("/api/v1/account/workspace", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ create_key: false }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not create your workspace.");
      trackActivationEvent("workspace_created");
      setNewKey(body.api_key || "");

      // Hydrate from the successful write before doing the read-after-write
      // refresh. This prevents a brief replica/read lag from making a newly
      // created workspace appear to have disappeared.
      const createdWorkspace = body.workspace as Workspace | null | undefined;
      if (createdWorkspace?.id) {
        setWorkspace(createdWorkspace);
        setWorkspaces([createdWorkspace]);
        setSelectedWorkspaceId(createdWorkspace.id);
        window.localStorage.setItem("trackmcp.selected_workspace_id", createdWorkspace.id);
      }
      let account: Account | null = null;
      try {
        account = await loadAccount(createdWorkspace?.id);
      } catch (reason) {
        // The write response is authoritative for this request. Keep the
        // workspace visible if a read replica has not caught up yet.
        if (!createdWorkspace) throw reason;
      }
      const activeWorkspace = account?.workspace || createdWorkspace || null;
      if (activeWorkspace) await Promise.all([loadAnalytics("30", activeWorkspace.id), loadToolQuality("30", activeWorkspace.id)]);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create your workspace."); }
    finally { setWorking(false); }
  }, [loadAccount, loadAnalytics, loadToolQuality]);
  const generateKey = async (options?: KeyCreationOptions) => {
    setWorking(true); setError("");
    try { const workspaceId = selectedWorkspaceId || workspace?.id; if (!workspaceId) throw new Error("Select a workspace before creating a connection key."); const response = await fetch("/api/v1/account/workspace", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspace_id: workspaceId, key_name: `server-${keys.length + 1}`, service_scope: options?.serviceScope || undefined, environment_scope: options?.environmentScope || undefined }) }); const body = await response.json(); if (!response.ok) throw new Error(body.error || "Could not create a connection key."); trackActivationEvent("api_key_created", { key_name_category: "server" }); setNewKey(body.api_key); await loadAccount(workspaceId); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create a connection key."); }
    finally { setWorking(false); }
  };
  const revokeKey = async (id: string) => {
    if (!window.confirm("Revoke this connection key? Any server using it will stop sending activity.")) return;
    const workspaceId = selectedWorkspaceId || workspace?.id;
    if (!workspaceId) { setError("Select a workspace before revoking a key."); return; }
    const response = await fetch(`/api/v1/account/keys/${id}?workspace_id=${encodeURIComponent(workspaceId)}`, { method: "DELETE" });
    if (!response.ok) { const body = await response.json(); setError(body.error || "Could not revoke the key."); return; }
    await loadAccount(workspaceId);
  };
  const rotateKey = async (id: string) => {
    if (!window.confirm("Rotate this key? The old key will stop working immediately, so update the server with the replacement.")) return;
    const workspaceId = selectedWorkspaceId || workspace?.id;
    if (!workspaceId) { setError("Select a workspace before rotating a key."); return; }
    setWorking(true); setError("");
    try {
      const response = await fetch(`/api/v1/account/keys/${id}/rotate?workspace_id=${encodeURIComponent(workspaceId)}`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not rotate the key.");
      trackActivationEvent("api_key_rotated", { key_name_category: "server" });
      setNewKey(body.api_key || "");
      await loadAccount(workspaceId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not rotate the key.");
    } finally { setWorking(false); }
  };

  useEffect(() => {
    if (LOCAL_DASHBOARD_BYPASS) {
      return;
    }
    const auth = getSupabaseBrowser().auth;
    let disposed = false;
    let settled = false;
    let authHydrationTimer: number | undefined;
    const clearAuthHydrationTimer = () => {
      if (authHydrationTimer !== undefined) {
        window.clearTimeout(authHydrationTimer);
        authHydrationTimer = undefined;
      }
    };

    // The OAuth callback can finish just after the dashboard mounts. Listen to
    // Supabase's authoritative session event as well as polling getUser(), so a
    // first-time OAuth user never gets the misleading sign-in empty state while
    // the shared .trackmcp.com cookie is still being committed.
    const hydrate = async (user: NonNullable<Awaited<ReturnType<typeof auth.getUser>>["data"]["user"]>) => {
      if (disposed || settled) return;
      settled = true;
      clearAuthHydrationTimer();
      setLoadPhase("workspace");
      setEmail(user.email || null);
      setDisplayName(userDisplayName(user));
      try {
        const preferred = window.localStorage.getItem("trackmcp.selected_workspace_id") || undefined;
        let account: Account;
        try {
          account = await loadAccount(preferred);
        } catch (reason) {
          const status = reason instanceof Error ? (reason as Error & { status?: number }).status : undefined;
          if (!preferred || status !== 404) throw reason;
          // A deleted or inaccessible workspace can remain in localStorage after
          // membership changes. Recover from the user's current memberships.
          window.localStorage.removeItem("trackmcp.selected_workspace_id");
          account = await loadAccount();
        }
        if (disposed) return;
        const activeWorkspaceId = account.workspace?.id || null;
        if (activeWorkspaceId) { setSelectedWorkspaceId(activeWorkspaceId); window.localStorage.setItem("trackmcp.selected_workspace_id", activeWorkspaceId); }
        if (!account.workspace && !autoProvisionAttempted.current) { autoProvisionAttempted.current = true; await createWorkspace(); }
        else if (account.workspace) {
          // The workspace is known, so the dashboard can render now. Analytics
          // and tool quality fill in behind it instead of holding the whole
          // page behind a spinner for five to ten seconds.
          if (!disposed) setLoading(false);
          void Promise.all([loadAnalytics("30", activeWorkspaceId || undefined), loadToolQuality("30", activeWorkspaceId || undefined)])
            .catch((reason) => { if (!disposed) setError(reason instanceof Error ? reason.message : "Could not refresh analytics."); });
        }
      } catch (reason) {
        if (!disposed) setLoadError(reason instanceof Error ? reason.message : "Could not load your account.");
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    authHydrationTimer = window.setTimeout(() => {
      if (disposed || settled) return;
      settled = true;
      setLoadError("We couldn't confirm your session in time. Retry the check, or sign in again if it keeps failing.");
      setLoading(false);
    }, AUTH_HYDRATION_TIMEOUT_MS);

    const { data: authState } = auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (session?.user) void hydrate(session.user);
    });

    void (async () => {
      try {
        // Keep a bounded fallback for browsers that restore the session without
        // emitting INITIAL_SESSION before the first render task completes.
        let user = (await auth.getUser()).data.user;
        for (let attempt = 0; !user && !settled && attempt < 7; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
          user = (await auth.getUser()).data.user;
        }
        if (user) return hydrate(user);
        if (!disposed && !settled) {
          settled = true;
          clearAuthHydrationTimer();
          setEmail(null);
          setDisplayName("");
          setLoading(false);
        }
      } catch {
        if (!disposed && !settled) {
          settled = true;
          clearAuthHydrationTimer();
          setLoadError("We couldn't verify your session. Retry the check, or sign in again if it keeps failing.");
          setLoading(false);
        }
      }
    })();

    return () => {
      disposed = true;
      clearAuthHydrationTimer();
      authState.subscription.unsubscribe();
    };
  }, [createWorkspace, loadAccount, loadAnalytics, loadToolQuality, retryToken]);

  // A slow sign-in or workspace load must not look like a hang: surface the
  // error state with an in-place retry instead of asking for a refresh.
  useEffect(() => {
    const timer = window.setTimeout(() => setSlowLoad(loading), loading ? 8_000 : 0);
    return () => window.clearTimeout(timer);
  }, [loading]);

 if (loading) return (
   <main className="dashboard-shell min-h-screen bg-canvas px-6 py-10 text-body sm:py-16" aria-busy="true" aria-live="polite">
     <div className="mx-auto max-w-4xl">
       <div className="flex items-center gap-3">
         <TrackMCPLogo asLink={false} mark size="nav" variant="mono" />
         <span className="text-xs font-semibold text-muted">Dashboard</span>
       </div>
       <section className="mt-10 rounded-2xl border border-line bg-paper p-7 shadow-[0_24px_60px_-44px_rgba(22,163,74,0.14)] sm:p-10">
         <div className="flex items-start gap-4">
           <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
             <Loader2 size={20} className="animate-spin" aria-hidden="true" />
           </span>
           <div>
             <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-strong">TrackMCP dashboard</p>
             <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Getting your workspace ready</h1>
             <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">We’re signing you in, loading your workspace, and preparing the dashboard. Your data is not being changed.</p>
           </div>
         </div>
         <div className="mt-8 grid gap-3 border-t border-line pt-6 sm:grid-cols-3" aria-label="Workspace preparation steps">
           {["Check your account", "Load your workspace", "Open your dashboard"].map((step, index) => (
             <div key={step} className="flex items-center gap-2 rounded-lg bg-canvas px-3 py-3 text-xs font-medium text-muted">
               <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-strong">{index + 1}</span>
               {step}
             </div>
           ))}
         </div>
         <div className="mt-6 grid gap-2" aria-hidden="true">
           <div className="h-2 w-2/5 animate-pulse rounded-full bg-line" />
           <div className="h-2 w-4/5 animate-pulse rounded-full bg-line" />
         </div>
         <p className="mt-4 text-xs text-faint">
           {loadPhase === "auth"
             ? "Step 1 of 3: confirming the session with your browser."
             : "Step 2 of 3: loading the workspace attached to this account."}
         </p>
         {slowLoad && (
           <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900" role="status">
             <p className="font-semibold">This is taking longer than usual.</p>
             <p className="mt-1">Your data has not been changed. Retry the check in place; if it still does not finish, the service may be briefly unavailable.</p>
             <div className="mt-3 flex flex-wrap gap-2">
               <button
                 type="button"
                 onClick={() => { setLoadError(""); setLoading(true); setSlowLoad(false); setRetryToken((value) => value + 1); }}
                 className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
               >
                 <RefreshCw size={13} aria-hidden="true" /> Retry now
               </button>
               <Link href="/signin" className="inline-flex cursor-pointer items-center rounded-md px-3 py-2 text-xs font-semibold text-amber-900 underline">
                 Sign in again
               </Link>
             </div>
           </div>
         )}
       </section>
     </div>
   </main>
 );
 if (loadError) return (
   <main className="dashboard-shell min-h-screen bg-canvas px-6 py-10 text-body sm:py-16">
     <div className="mx-auto max-w-2xl">
       <div className="flex items-center gap-3">
         <TrackMCPLogo asLink={false} mark size="nav" variant="mono" />
         <span className="text-xs font-semibold text-muted">Dashboard</span>
       </div>
       <section className="mt-10 rounded-2xl border border-red-200 bg-white p-7 shadow-[0_24px_60px_-44px_rgba(22,163,74,0.14)] sm:p-9" role="alert">
         <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-red-700">We could not open your workspace</p>
         <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">The dashboard did not finish loading</h1>
         <p className="mt-2 text-sm leading-6 text-muted">{loadError}</p>
         <p className="mt-2 text-xs leading-6 text-faint">Nothing was changed in your workspace. The check runs again in place; it does not reload the page.</p>
         <div className="mt-6 flex flex-wrap gap-3">
           <button
             type="button"
             onClick={() => { setLoadError(""); setLoading(true); setSlowLoad(false); setRetryToken((value) => value + 1); }}
             className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
           >
             <RefreshCw size={15} aria-hidden="true" /> Retry
           </button>
           <Link href="/signin" className="inline-flex cursor-pointer items-center rounded-lg border border-line-strong bg-white px-5 py-3 text-sm font-medium text-ink hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
             Sign in again
           </Link>
         </div>
       </section>
     </div>
   </main>
 );
 if (!email) return <main className="mx-auto min-h-screen max-w-xl px-6 py-24"><p className="text-xs font-semibold uppercase tracking-wide text-brand">TrackMCP dashboard</p><h1 className="mt-3 text-4xl font-medium tracking-tight text-ink">Open your TrackMCP dashboard.</h1><p className="mt-4 text-muted">Sign in if you already have an account, or create one to connect a server and see how your MCP is being used.</p>{error && <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{error}</p>}<div className="mt-7 flex flex-wrap gap-3"><Link href="/signin" className="inline-flex cursor-pointer rounded-lg bg-ink px-5 py-3 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">Sign in to continue</Link><Link href="/signup" className="inline-flex cursor-pointer rounded-lg border border-line-strong bg-white px-5 py-3 text-sm font-medium text-ink hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">Create an account</Link>{error && <button type="button" onClick={() => window.location.reload()} className="inline-flex cursor-pointer rounded-lg border border-line-strong bg-white px-5 py-3 text-sm font-medium text-ink hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Refresh</button>}</div></main>;
  const selectWorkspace = async (workspaceId: string) => { if (!workspaceId || workspaceId === selectedWorkspaceId) return; setWorking(true); setError(""); setSelectedWorkspaceId(workspaceId); window.localStorage.setItem("trackmcp.selected_workspace_id", workspaceId); try { const account = await loadAccount(workspaceId); await Promise.all([loadAnalytics("30", account.workspace?.id || workspaceId), loadToolQuality("30", account.workspace?.id || workspaceId)]); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not switch workspaces."); } finally { setWorking(false); } };
  return <DashboardApp displayName={displayName || email} workspace={workspace} workspaces={workspaces} keys={keys} analytics={analytics} toolQuality={toolQuality} newKey={newKey} working={working} error={error} dataLoading={dataPending} initialView={initialView} onGenerateKey={generateKey} onRevokeKey={revokeKey} onRotateKey={rotateKey} onDismissKey={() => setNewKey("")} onSelectWorkspace={selectWorkspace} onRefresh={async (days) => {
    if (LOCAL_DASHBOARD_BYPASS) return;
    try {
      const [fresh] = await Promise.all([loadAnalytics(days, selectedWorkspaceId || undefined), loadToolQuality(days, selectedWorkspaceId || undefined)]);
      return {
        total_events: typeof fresh?.total_events === "number" ? fresh.total_events : null,
        services: Array.isArray(fresh?.services) ? fresh.services : [],
      };
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh analytics.");
      return { total_events: null };
    }
  }} onCreateWorkspace={createWorkspace} onSignOut={() => { if (LOCAL_DASHBOARD_BYPASS) window.location.href = "https://trackmcp.com"; else void getSupabaseBrowser().auth.signOut().then(() => { window.location.href = "https://trackmcp.com"; }); }} />;
}

export default function DashboardPage() {
  return <DashboardPageContent />;
}
