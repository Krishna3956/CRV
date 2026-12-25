/* Who may operate on the directory.

   The directory had no operator notion at all: taking a listing down meant
   running SQL against Supabase by hand. The smallest notion that works is an
   allowlist of the owner's own signed-in account, because that is the only
   identity the app already knows how to verify (the Supabase session behind
   the dashboard).

   TRACKMCP_OPERATOR_EMAILS overrides the list with a comma-separated set of
   addresses, so the owner can add or rotate an account without a code change.
   When it is unset or blank the built-in owner account stays in force; the
   list never widens to "any signed-in user". */

export const OPERATOR_EMAILS_ENV = "TRACKMCP_OPERATOR_EMAILS";

/* The owner's own accounts: the address the dashboard and OAuth audits were
   done with, plus the second address he uses for the same identity. Both are
   here because nobody can establish from the repository which one he actually
   signs in to app.trackmcp.com with, and a wrong single guess would 403 him out
   of his own console with no way back in short of an environment change.
   Keeping them here means the operator route works on a deployment where
   nobody remembered to set the variable. */
export const DEFAULT_OPERATOR_EMAILS: readonly string[] = ["krishnaatmu@gmail.com", "krishna.goyal.3956@gmail.com"];

export function operatorEmails(): string[] {
  const configured = (process.env[OPERATOR_EMAILS_ENV] || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return configured.length ? configured : [...DEFAULT_OPERATOR_EMAILS];
}

export function isOperatorEmail(email: string | null | undefined): boolean {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  return operatorEmails().includes(normalized);
}
