"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Rocket,
  Users,
  Zap,
  GitBranch,
  Mail,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { sendWeb3Form } from "@/lib/web3forms";
import { captureSubmissionAttribution, trackMarketingEvent } from "@/lib/marketing-analytics";

/* Full submit-a-tool page: a focused three-field submission flow. Posts to
   /api/repository/submit while preserving the existing attribution contract. */

const WHY = [
  { icon: Users, title: "Reach MCP builders", body: "Give your server a public listing that people can discover, inspect, and share." },
  { icon: Zap, title: "Keep your listing useful", body: "We pull repository details and documentation so visitors can evaluate the server before installing it." },
  { icon: Zap, title: "Stay discoverable", body: "Give builders one clear place to find and evaluate your server." },
];

const FAQS = [
  {
    q: "Why should I submit my MCP tool?",
    a: "TrackMCP is an MCP server directory. Submitting gives your server a public page with repository details and documentation pulled from your README.",
  },
  { q: "Is my tool reviewed before it is listed?", a: "No. It appears in the directory as soon as you submit it. We look at new listings afterwards and take down anything that does not belong." },
  { q: "Is there a cost to submit?", a: "No, submitting your tool is completely free." },
  { q: "What if my tool is taken down?", a: "A listing we take down is no longer public. If you think that was a mistake, email support@trackmcp.com and we will look at it." },
  { q: "Can I edit after submitting?", a: "Not in the form yet. Email support@trackmcp.com with the correction and we will update the listing." },
  { q: "What makes a good MCP tool?", a: "A well-documented GitHub repo with clear setup, examples, and an active maintenance history." },
];

const URL_RE = /^https?:\/\/(www\.)?github\.com\/[\w-]+\/[\w.-]+\/?$/;

export function SubmitClient() {
  const [url, setUrl] = useState("");
  const [email, setEmail] = useState("");
  const [selfReportedSource, setSelfReportedSource] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [listingUrl, setListingUrl] = useState("");
  const [message, setMessage] = useState("");
  // The submit response issues a token bound to the new listing, which is what
  // lets the submitter withdraw it from this screen without an account.
  const [listingId, setListingId] = useState("");
  const [withdrawalToken, setWithdrawalToken] = useState("");
  const [withdrawState, setWithdrawState] = useState<"idle" | "confirm" | "working" | "removed" | "error">("idle");
  const [withdrawError, setWithdrawError] = useState("");
  const formStarted = useRef(false);
  const formSessionId = useRef<string | null>(null);
  const urlValid = URL_RE.test(url);

  const getFormSessionId = () => {
    if (!formSessionId.current) formSessionId.current = crypto.randomUUID();
    return formSessionId.current;
  };

  useEffect(() => {
    captureSubmissionAttribution();
  }, []);

  const markFormStarted = () => {
    if (formStarted.current) return;
    formStarted.current = true;
    trackMarketingEvent("submission_form_started", {
      form_session_id: getFormSessionId(),
      landing_pathname: window.location.pathname,
    });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    markFormStarted();
    setStatus("loading");
    setMessage("");
    setListingUrl("");
    const submissionEventId = crypto.randomUUID();
    trackMarketingEvent("submission_attempted", {
      form_session_id: getFormSessionId(),
      submission_event_id: submissionEventId,
      has_email: Boolean(email),
      wants_featured: false,
    });
    try {
      const submissionAttribution = captureSubmissionAttribution();
      const res = await fetch("/api/repository/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          email,
          wantsFeatured: false,
          submission_event_id: submissionEventId,
          submission_attribution: {
            ...submissionAttribution,
            self_reported_source: selfReportedSource,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        trackMarketingEvent("submission_failed", {
          submission_event_id: submissionEventId,
          failure_kind: "validation_or_server",
          status_code: res.status,
        });
        setStatus("error");
        setMessage(data.error || "Failed to submit tool.");
        setListingUrl(typeof data.listing_url === "string" ? data.listing_url : "");
        return;
      }
      trackMarketingEvent("submission_completed", {
        submission_event_id: data.submission_event_id,
        first_touch_source: submissionAttribution?.first_touch_source || "unattributed",
        last_touch_source: submissionAttribution?.last_touch_source || "unattributed",
        referrer_hostname: submissionAttribution?.referrer_hostname || null,
        utm_source: submissionAttribution?.utm_source || null,
        utm_medium: submissionAttribution?.utm_medium || null,
        utm_campaign: submissionAttribution?.utm_campaign || null,
        landing_pathname: submissionAttribution?.landing_pathname || null,
        self_reported_source: selfReportedSource,
      });
      void sendWeb3Form({
        subject: `New MCP submission, ${data.repo_name || url}`,
        from_name: "TrackMCP · MCP Submit",
        repository: url,
        email,
        wants_featured: "No",
        how_did_you_hear_about_trackmcp: selfReportedSource,
        source: "Submit page",
      });
      setListingUrl(typeof data.listing_url === "string" ? data.listing_url : "");
      setListingId(typeof data.listing_id === "string" ? data.listing_id : "");
      setWithdrawalToken(typeof data.withdrawal_token === "string" ? data.withdrawal_token : "");
      setStatus("done");
    } catch {
      trackMarketingEvent("submission_failed", {
        submission_event_id: submissionEventId,
        failure_kind: "network_or_client",
      });
      setStatus("error");
      setMessage("Something went wrong. Please try again.");
    }
  };

  const withdraw = async () => {
    if (!listingId || !withdrawalToken) return;
    setWithdrawState("working");
    setWithdrawError("");
    try {
      const res = await fetch("/api/repository/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listing_id: listingId, token: withdrawalToken }),
      });
      const data = await res.json();
      if (!res.ok && !data.already_removed) {
        setWithdrawState("error");
        setWithdrawError(data.error || "Could not remove the listing.");
        return;
      }
      setWithdrawState("removed");
      setListingUrl("");
    } catch {
      setWithdrawState("error");
      setWithdrawError("Something went wrong. Please try again.");
    }
  };

  if (status === "done") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-28 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand-strong">
          <CheckCircle2 className="h-8 w-8" />
        </span>
        <h2 className="mt-5 text-[24px] font-medium text-ink">Thank you!</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Your tool is in the directory now. We look at new listings afterwards and take down anything that does not belong.
        </p>
        {listingUrl && withdrawState !== "removed" && (
          <a href={listingUrl} className="mt-4 inline-flex items-center justify-center rounded-lg border border-line px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-mist">
            View your listing
          </a>
        )}
        {withdrawState === "removed" && (
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
            Your listing is out of the directory. Its public page no longer exists.
          </p>
        )}
        <Link
          href="/repository"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-ink px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-black"
        >
          Back to directory
        </Link>
        {listingId && withdrawalToken && withdrawState !== "removed" && (
          <div className="mt-8 w-full border-t border-line pt-5">
            {withdrawState === "confirm" || withdrawState === "working" ? (
              <>
                <p className="text-[13.5px] leading-relaxed text-muted">
                  Remove your listing? Its public page stops working straight away.
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={withdraw}
                    disabled={withdrawState === "working"}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {withdrawState === "working" ? <><Loader2 size={14} className="animate-spin" /> Removing</> : "Yes, remove it"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setWithdrawState("idle"); setWithdrawError(""); }}
                    disabled={withdrawState === "working"}
                    className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    Keep it
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[13px] text-muted">Submitted the wrong repository?</p>
                <button
                  type="button"
                  onClick={() => { setWithdrawState("confirm"); setWithdrawError(""); }}
                  className="mt-2 inline-flex cursor-pointer items-center justify-center rounded-lg border border-line px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-mist"
                >
                  Remove this listing
                </button>
              </>
            )}
            {withdrawError && <p className="mt-2 text-[12.5px] text-amber-600">{withdrawError}</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        {/* left — value prop */}
        <div className="order-2 flex flex-col gap-8 lg:order-1">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-[12px] font-medium text-brand">
              <Rocket size={12} /> Join the community
            </span>
            <h1 className="mt-4 text-[28px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[34px]">
              List your MCP server in the directory
            </h1>
            <p className="mt-3 text-[15.5px] leading-[1.5] text-muted">
              Share your MCP server or tool and connect with an active, growing community
              building the future of AI.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {WHY.map((w) => (
              <div key={w.title} className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-strong">
                  <w.icon size={15} />
                </span>
                <div>
                  <div className="text-[14px] font-medium text-ink">{w.title}</div>
                  <div className="text-[13px] leading-relaxed text-muted">{w.body}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* right — form */}
        <div className="order-1 lg:order-2">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_28px_80px_-44px_rgba(10,10,10,0.3)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink">Submit your MCP</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand-strong">
                <CheckCircle2 size={13} /> Always free
              </span>
            </div>
            <p className="mt-1.5 text-[13.5px] text-muted">
              Three short steps. We handle the repository details for you.
            </p>

            <form
              onSubmit={submit}
              onFocusCapture={markFormStarted}
              onInvalidCapture={(event) => {
                const target = event.target as HTMLInputElement;
                trackMarketingEvent("submission_field_error", {
                  form_session_id: getFormSessionId(),
                  field: target.id || "unknown",
                  error_kind: target.validity.typeMismatch ? "invalid_format" : "required",
                });
              }}
              className="mt-5 space-y-5"
            >
              <div>
                <label htmlFor="gh" className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-body">
                  <GitBranch size={14} className="text-brand-strong" /> GitHub repository{" "}
                  <span className="text-amber-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="gh"
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://github.com/username/repository"
                    className="w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 pr-10 text-[14.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  {urlValid && (
                    <CheckCircle2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-brand" />
                  )}
                </div>
                <p className="mt-1.5 text-[12px] text-faint">We&apos;ll fetch your repo details automatically.</p>
              </div>

              <div>
                <label htmlFor="em" className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-body">
                  <Mail size={14} className="text-brand-strong" /> Email address{" "}
                  <span className="text-amber-600">*</span>
                </label>
                <input
                  id="em"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-line-strong bg-white px-3.5 py-3 text-[14.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
                <p className="mt-1.5 text-[12px] text-faint">
                  Only used to reach you about this listing. There is no confirmation email: your listing goes live the moment you submit.
                </p>
              </div>

              {email.trim().length > 0 && (
                <div>
                  <label htmlFor="source" className="mb-1.5 flex items-center gap-1.5 text-[13px] font-medium text-body">
                    How did you hear about TrackMCP? <span className="text-[12px] font-normal text-faint">optional</span>
                  </label>
                  <div className="relative">
                    <select
                      id="source"
                      value={selfReportedSource}
                      onChange={(e) => setSelfReportedSource(e.target.value)}
                      className="w-full appearance-none rounded-lg border border-line-strong bg-white px-3.5 py-3 pr-10 text-[14.5px] text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
                    >
                      <option value="">Prefer not to say</option>
                      <option value="google">Google or another search engine</option>
                      <option value="chatgpt">ChatGPT or another AI assistant</option>
                      <option value="github">GitHub</option>
                      <option value="social_media">Social media</option>
                      <option value="community">Community, Discord, Slack, or forum</option>
                      <option value="email_newsletter">Email or newsletter</option>
                      <option value="friend_or_colleague">Friend or colleague</option>
                      <option value="other">Other</option>
                    </select>
                    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-faint">⌄</span>
                  </div>
                  <p className="mt-1.5 text-[12px] text-faint">One answer helps us understand which channels bring builders here.</p>
                </div>
              )}

              {status === "error" && (
                <div className="text-[13px] text-amber-600">
                  <p>{message}</p>
                  {listingUrl && (
                    <a href={listingUrl} className="mt-1 inline-block font-medium text-brand-strong hover:underline">
                      Open the existing listing
                    </a>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={status === "loading"}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {status === "loading" ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Submitting
                  </>
                ) : (
                  <>
                    <Rocket size={16} /> Submit MCP
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[12px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                Secure submission · in the directory as soon as you submit
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* FAQ */}
      <div className="mx-auto mt-14 max-w-3xl border-t border-line pt-12">
        <div className="text-center">
          <h2 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Frequently asked questions</h2>
          <p className="mx-auto mt-2 max-w-xl text-[15px] text-muted">
            Everything you need to know about submitting your MCP to the directory.
          </p>
        </div>
        <div className="mt-6 flex flex-col gap-2.5">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-xl border border-line bg-white transition-colors hover:border-line-strong">
              <summary className="flex cursor-pointer items-center justify-between gap-3 p-4 text-[14.5px] font-medium text-ink">
                {f.q}
                <span className="text-faint transition-transform group-open:rotate-180">▾</span>
              </summary>
              <div className="border-t border-line px-4 py-3 text-[13.5px] leading-relaxed text-muted">{f.a}</div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
