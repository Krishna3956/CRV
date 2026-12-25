"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Trash2 } from "lucide-react";

type Removed = { slug: string; repo_name: string | null; github_url: string };

/* Operator console: type the slug of a listing and take it out of the
   directory. Two steps on purpose, because removing a listing is destructive
   and the operator should see exactly which one is about to go. */

export function OperatorConsole({ operatorEmail }: { operatorEmail: string }) {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [reason, setReason] = useState("");
  const [stage, setStage] = useState<"idle" | "confirm" | "working" | "done" | "error">("idle");
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [error, setError] = useState("");

  const remove = async () => {
    setStage("working");
    setError("");
    try {
      const res = await fetch("/api/v1/operator/repository/takedown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStage("error");
        setError(data.error || "Could not remove the listing.");
        return;
      }
      setRemoved({
        slug: typeof data.slug === "string" ? data.slug : slug,
        repo_name: typeof data.removed?.repo_name === "string" ? data.removed.repo_name : null,
        github_url: typeof data.removed?.github_url === "string" ? data.removed.github_url : "",
      });
      setStage("done");
      // The audit list is rendered on the server, so pull it again instead of
      // showing a removal that the list below still does not know about.
      router.refresh();
    } catch {
      setStage("error");
      setError("Something went wrong. Please try again.");
    }
  };

  const reset = () => {
    setSlug("");
    setReason("");
    setRemoved(null);
    setError("");
    setStage("idle");
  };

  if (stage === "done" && removed) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-strong">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-[18px] font-medium text-ink">Removed from the directory</h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
              <span className="font-medium text-ink">{removed.repo_name || removed.slug}</span> is archived. Its public page
              now returns 404, and it is out of the directory and the sitemap. The audit line records you, the reason and a
              before/after snapshot.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={`/tool/${encodeURIComponent(removed.slug)}`}
            className="inline-flex items-center justify-center rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-mist"
          >
            Check the public page
          </a>
          <a
            href="/repository"
            className="inline-flex items-center justify-center rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-mist"
          >
            Open the directory
          </a>
          <button
            type="button"
            onClick={reset}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-black"
          >
            Remove another listing
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (stage === "confirm") void remove();
        else setStage("confirm");
      }}
      className="rounded-2xl border border-line bg-white p-6"
    >
      <div className="flex items-center gap-2">
        <Trash2 className="h-4 w-4 text-brand-strong" />
        <h2 className="text-[18px] font-medium text-ink">Remove a listing</h2>
      </div>
      <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
        The listing is archived, not deleted: its public page 404s, it leaves the directory and the sitemap, and the row stays
        in the database with an audit line.
      </p>

      <div className="mt-4">
        <label htmlFor="slug" className="mb-1.5 block text-[13px] font-medium text-body">
          Listing slug
        </label>
        <input
          id="slug"
          required
          value={slug}
          onChange={(event) => {
            setSlug(event.target.value);
            if (stage !== "idle") setStage("idle");
          }}
          placeholder="owner--repo"
          className="w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 text-[14.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        <p className="mt-1.5 text-[12px] text-faint">The slug in the listing URL, e.g. /tool/owner--repo. The bare repo name works too.</p>
      </div>

      <div className="mt-4">
        <label htmlFor="reason" className="mb-1.5 block text-[13px] font-medium text-body">
          Reason <span className="text-[12px] font-normal text-faint">optional, kept in the audit line</span>
        </label>
        <input
          id="reason"
          value={reason}
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Spam, duplicate, owner request…"
          className="w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 text-[14.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </div>

      {stage === "confirm" && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="text-[13px] leading-relaxed text-amber-800">
            Remove <span className="font-medium">{slug}</span>? Its public page stops working straight away.
          </p>
        </div>
      )}

      {stage === "error" && error && <p className="mt-4 text-[13px] text-amber-600">{error}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={stage === "working" || !slug.trim()}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
        >
          {stage === "working" ? (
            <><Loader2 size={15} className="animate-spin" /> Removing</>
          ) : stage === "confirm" ? (
            "Yes, remove it"
          ) : (
            "Remove listing"
          )}
        </button>
        {stage === "confirm" && (
          <button
            type="button"
            onClick={() => setStage("idle")}
            disabled={stage === "working"}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-line px-4 py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-mist"
          >
            Cancel
          </button>
        )}
      </div>
      <p className="mt-3 text-[12px] text-faint">Signed in as {operatorEmail}.</p>
    </form>
  );
}
