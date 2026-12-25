import { createHmac, timingSafeEqual } from "node:crypto";

/* Proving that a withdrawal came from the submitter.

   A submitter has no account: the form asks for an email address and nothing
   else, so there is no session to check. The submit response therefore carries
   a token signed with a server-only secret, the confirmation screen keeps it,
   and the withdraw route accepts it as proof that the caller is the person who
   submitted that listing.

   The token is bound to the listing id, so it cannot be moved to another row,
   and it needs no table of its own. Rotating the secret invalidates every
   outstanding token, which is the intended way to revoke them. */

const TOKEN_CONTEXT = "trackmcp-listing-withdrawal:v1";

/* Reuse a secret the deployment already has rather than adding a new required
   one: the withdrawal secret when it is set, otherwise the device-key
   derivation secret, otherwise the service-role key. Without any of them the
   token is not issued and the confirmation screen simply offers no withdraw
   button. */
export function withdrawalSecret(): string | null {
  const secret =
    process.env.TRACKMCP_WITHDRAWAL_SECRET ||
    process.env.TRACKMCP_DEVICE_KEY_DERIVATION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  return secret || null;
}

function sign(listingId: string, secret: string): string {
  return createHmac("sha256", secret).update(`${TOKEN_CONTEXT}:${listingId}`).digest("base64url");
}

export function withdrawalToken(listingId: string): string | null {
  const secret = withdrawalSecret();
  if (!secret || !listingId) return null;
  return sign(listingId, secret);
}

export function verifyWithdrawalToken(listingId: string, token: string): boolean {
  const secret = withdrawalSecret();
  if (!secret || !listingId || !token) return false;
  const expected = Buffer.from(sign(listingId, secret), "utf8");
  const provided = Buffer.from(token, "utf8");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}
