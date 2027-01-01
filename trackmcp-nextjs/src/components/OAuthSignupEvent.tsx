"use client";

import { useEffect } from "react";
import { trackActivationEvent } from "@/lib/marketing-analytics";

const COOKIE = "trackmcp_oauth_signup";

/**
 * Social sign-up finishes on a server redirect, so nothing client-side ever
 * sees it. The callback leaves a short-lived cookie naming the provider; this
 * turns it into the same sign_up event the email path already sends, then
 * clears it so a reload cannot double-count.
 */
export function OAuthSignupEvent() {
  useEffect(() => {
    const match = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${COOKIE}=`));
    if (!match) return;
    const provider = decodeURIComponent(match.slice(COOKIE.length + 1)) || "oauth";
    document.cookie = `${COOKIE}=; max-age=0; path=/`;
    trackActivationEvent("signup_completed", { auth_mode: provider });
  }, []);

  return null;
}
