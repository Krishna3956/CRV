-- Founder OS OAuth authorization-code redemptions.
-- EXPLICIT RELEASE REVIEW: creates one table that records which authorization
-- codes have been redeemed, so a code is single use. It stores no token and no
-- credential; the code itself stays an HMAC-signed blob, and the row exists
-- only to make the second redemption fail.

create table if not exists public.mcp_oauth_authorization_codes (
  nonce text primary key,
  workspace_id uuid not null references public.trackmcp_workspaces(id) on delete cascade,
  client_id text not null,
  redirect_uri text not null,
  code_challenge text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz
);

-- Rows are only interesting until they expire; the index keeps the redemption
-- update and any later sweep cheap.
create index if not exists idx_mcp_oauth_authorization_codes_expires
  on public.mcp_oauth_authorization_codes (expires_at);

alter table public.mcp_oauth_authorization_codes enable row level security;
revoke all on public.mcp_oauth_authorization_codes from public, anon, authenticated;
grant select, insert, update on public.mcp_oauth_authorization_codes to service_role;
