import { getSupabaseServer } from "@/lib/auth/supabase-server";
import { isOperatorEmail } from "./operator";

/* Resolve the caller of an operator surface from the dashboard session.

   Three outcomes, and only the third one may act:
     anonymous                no signed-in dashboard session
     signed_in_not_operator   a real session, but not the owner's account
     operator                 the owner's own account
   A missing or broken Supabase configuration is treated as anonymous, so the
   route fails closed instead of opening up. */

export type OperatorSession =
  | { state: "anonymous" }
  | { state: "signed_in_not_operator"; email: string }
  | { state: "operator"; user: { id: string; email: string } };

export async function checkOperator(): Promise<OperatorSession> {
  let user: { id: string; email?: string | null } | null = null;
  try {
    const auth = await getSupabaseServer();
    const { data, error } = await auth.auth.getUser();
    user = error ? null : data.user;
  } catch {
    user = null;
  }
  if (!user) return { state: "anonymous" };
  const email = (user.email || "").trim().toLowerCase();
  if (!isOperatorEmail(email)) return { state: "signed_in_not_operator", email };
  return { state: "operator", user: { id: user.id, email } };
}
