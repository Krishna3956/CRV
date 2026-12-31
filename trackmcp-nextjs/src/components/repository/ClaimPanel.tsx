"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";

/* Claim verification UI.

   Three states matter to the person in front of it: not signed in, signed in
   and not yet proved, and done. Everything the panel says about progress comes
   from the server response, never from an assumption about what just happened. */

export type ClaimPanelProps = {
  slug: string;
  repoName: string;
  repoOwner: string;
  signedIn: boolean;
  claimed: boolean;
  claimedByMe: boolean;
  badgeMarkdown: string;
  badgeUrl: string;
  toolUrl: string;
  signInHref: string;
};

export function ClaimPanel(props: ClaimPanelProps) {
  const [state, setState] = useState<"idle" | "checking" | "done" | "error">(
    props.claimedByMe ? "done" : "idle",
  );
  const [message, setMessage] = useState("");
  const [claimCode, setClaimCode] = useState("");
  const [copied, setCopied] = useState<"badge" | "code" | null>(null);

  const copy = async (text: string, which: "badge" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const claim = async () => {
    setState("checking");
    setMessage("");
    try {
      const response = await fetch("/api/repository/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: props.slug }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        claimed?: boolean;
        error?: string;
        claim_code?: string;
      };
      if (response.ok && payload.claimed) {
        setState("done");
        return;
      }
      if (payload.claim_code) setClaimCode(payload.claim_code);
      setMessage(payload.error || "We could not verify that yet.");
      setState("error");
    } catch {
      setMessage("The claim could not be checked. Try again in a moment.");
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-[15px] font-medium text-ink">
          <Check size={18} className="text-[#2f6f4f]" /> This listing is claimed by you.
        </div>
        <div>
          <h2 className="text-[17px] font-medium text-ink">Put the badge in your README</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">
            It shows your listing is claimed and links back to it. Add this line to your README:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-paper p-3 text-[12.5px] leading-relaxed text-ink">
            {props.badgeMarkdown}
          </pre>
          <button
            type="button"
            onClick={() => copy(props.badgeMarkdown, "badge")}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
          >
            {copied === "badge" ? <Check size={14} /> : <Copy size={14} />}
            {copied === "badge" ? "Copied" : "Copy the badge line"}
          </button>
        </div>
        <p className="text-[13.5px] leading-relaxed text-muted">
          Your badge image:{" "}
          <a className="underline" href={props.badgeUrl} target="_blank" rel="noopener noreferrer">
            {props.badgeUrl}
          </a>
          . Your listing:{" "}
          <a className="underline" href={props.toolUrl} target="_blank" rel="noopener noreferrer">
            {props.toolUrl}
          </a>
          .
        </p>
      </div>
    );
  }

  if (!props.signedIn) {
    return (
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-muted">
          Sign in with the GitHub account that owns <span className="font-medium text-ink">{props.repoOwner}</span> and we
          can confirm the listing in one step. If the repository belongs to an organisation, sign in with any account and
          we will show you a one-line proof you can commit instead.
        </p>
        <a
          href={props.signInHref}
          className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-black"
        >
          Sign in to claim
        </a>
      </div>
    );
  }

  if (props.claimed && !props.claimedByMe) {
    return (
      <p className="text-[15px] leading-relaxed text-muted">
        This listing has already been claimed by its owner. If that is wrong, email{" "}
        <a className="underline" href="mailto:krishna@trackmcp.com">krishna@trackmcp.com</a> and we will sort it out.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-muted">
        We check two things in order: that you are signed in with the GitHub account that owns{" "}
        <span className="font-medium text-ink">{props.repoOwner}</span>, or that you can commit a one-line proof to the
        repository.
      </p>
      <button
        type="button"
        onClick={claim}
        disabled={state === "checking"}
        className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-black disabled:opacity-60"
      >
        {state === "checking" ? <Loader2 size={15} className="animate-spin" /> : null}
        {state === "checking" ? "Checking" : "Claim this listing"}
      </button>

      {message && <p className="text-[14px] leading-relaxed text-[#8a3b2a]">{message}</p>}

      {claimCode && (
        <div className="rounded-lg border border-line bg-paper p-4">
          <h2 className="text-[15px] font-medium text-ink">Commit this line instead</h2>
          <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
            Create the file <code className="text-ink">.trackmcp/claim.txt</code> in {props.repoName} on the default
            branch, containing exactly this code, then press Claim again. You can delete the file after the claim is
            confirmed.
          </p>
          <pre className="mt-3 rounded border border-line bg-white p-2 text-[12.5px] text-ink">{claimCode}</pre>
          <button
            type="button"
            onClick={() => copy(claimCode, "code")}
            className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink underline"
          >
            {copied === "code" ? <Check size={14} /> : <Copy size={14} />}
            {copied === "code" ? "Copied" : "Copy the code"}
          </button>
        </div>
      )}
    </div>
  );
}
