"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackActivationEvent } from "@/lib/marketing-analytics";

const COOKIE = "trackmcp_oauth_signup";
const READY_TIMEOUT_MS = 30_000;
const POLL_MS = 500;

function readSignupCookie(): string | null {
  const entry = document.cookie
    .split("; ")
    .find((candidate) => candidate.startsWith(`${COOKIE}=`));
  if (!entry) return null;
  const value = decodeURIComponent(entry.slice(COOKIE.length + 1)).trim();
  return value || "oauth";
}

function clearSignupCookie() {
  document.cookie = `${COOKIE}=; max-age=0; path=/`;
}

/**
 * Social sign-up finishes on a server redirect, so nothing client-side ever
 * sees it. The callback leaves a short-lived cookie naming the provider; this
 * turns it into the same sign_up event the email path sends.
 *
 * gtag loads with strategy="lazyOnload", so on the page a redirect lands on it
 * is normally not ready yet and an immediate call would be dropped silently,
 * which is how this went unnoticed for a month. So wait for it, keep the cookie
 * until the event has actually been sent, and say so in the console when it
 * never arrives. A later page view inside the cookie's five minutes retries.
 */
export function OAuthSignupEvent() {
  const pathname = usePathname();

  useEffect(() => {
    const provider = readSignupCookie();
    if (!provider) return;
    if (provider === "oauth") {
      console.warn("[trackmcp] sign_up has no provider on the account; auth_mode fell back to oauth");
    }

    const gtagReady = () => typeof (window as { gtag?: unknown }).gtag === "function";
    const fire = () => {
      trackActivationEvent("signup_completed", { auth_mode: provider });
      clearSignupCookie();
    };

    if (gtagReady()) {
      fire();
      return;
    }

    let settled = false;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (settled) return;
      if (gtagReady()) {
        settled = true;
        window.clearInterval(timer);
        fire();
        return;
      }
      if (Date.now() - startedAt >= READY_TIMEOUT_MS) {
        settled = true;
        window.clearInterval(timer);
        console.error(
          `[trackmcp] sign_up not sent on ${pathname}: gtag was not ready after 30s. The signup cookie is kept, so the next page view retries.`,
        );
      }
    }, POLL_MS);

    return () => {
      settled = true;
      window.clearInterval(timer);
    };
  }, [pathname]);

  return null;
}
