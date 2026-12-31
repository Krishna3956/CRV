-- Claims for directory listings. Requires explicit release review: the
-- constraint on mcp_tools is added and validated by hand in the same release
-- as the claim code, so a partial apply leaves the column pair unconstrained.
-- Ownership claims for directory listings.
--
-- mcp_tools is publicly readable with the anon key, so the public row carries
-- only the fact that a listing is claimed (claimed_at) and how (claim_method).
-- The account that claimed it, the GitHub login behind the proof and the
-- evidence stay in mcp_tool_claims, which is readable only by service_role.
--
-- Additive only: existing rows keep claimed_at = null.

alter table public.mcp_tools
  add column if not exists claimed_at timestamptz,
  add column if not exists claim_method text,
  add column if not exists ingest_source text;

create index if not exists idx_mcp_tools_claimed_at
  on public.mcp_tools (claimed_at)
  where claimed_at is not null;

-- A claim is either complete or absent; never half written.
alter table public.mcp_tools
  add constraint mcp_tools_claim_pair_check
  check ((claimed_at is null) = (claim_method is null)) not valid;

alter table public.mcp_tools validate constraint mcp_tools_claim_pair_check;

create table if not exists public.mcp_tool_claims (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.mcp_tools(id) on delete cascade,
  user_id uuid not null,
  method text not null check (method in ('github_owner', 'repo_file')),
  github_login text,
  evidence jsonb,
  created_at timestamptz not null default now()
);

-- First claim wins. One row per listing is the guard that makes a double click,
-- two tabs or two accounts resolve to a single claim instead of two audit rows.
create unique index if not exists mcp_tool_claims_one_per_tool
  on public.mcp_tool_claims (tool_id);

create unique index if not exists mcp_tool_claims_tool_user
  on public.mcp_tool_claims (tool_id, user_id);

create index if not exists idx_mcp_tool_claims_user on public.mcp_tool_claims (user_id);
create index if not exists idx_mcp_tool_claims_created on public.mcp_tool_claims (created_at desc);

-- Owner notifications live here, not on the public row: the minute an owner was
-- mailed is not directory data.
create table if not exists public.mcp_tool_owner_notifications (
  tool_id uuid primary key references public.mcp_tools(id) on delete cascade,
  sent_at timestamptz not null default now(),
  channel text not null default 'email',
  claim_link_sent boolean not null default true
);

alter table public.mcp_tool_claims enable row level security;
revoke all on table public.mcp_tool_claims from anon, authenticated;
revoke all on table public.mcp_tool_claims from public;
grant select, insert on table public.mcp_tool_claims to service_role;

alter table public.mcp_tool_owner_notifications enable row level security;
revoke all on table public.mcp_tool_owner_notifications from anon, authenticated;
revoke all on table public.mcp_tool_owner_notifications from public;
grant select, insert, update on table public.mcp_tool_owner_notifications to service_role;

comment on column public.mcp_tools.claimed_at is 'When the listing was claimed; the claiming account stays in mcp_tool_claims';
comment on column public.mcp_tools.claim_method is 'github_owner | repo_file';
comment on column public.mcp_tools.ingest_source is 'human_submission | crawler | import';

-- Verification the reviewer asked for:
-- select grantee, privilege_type from information_schema.role_table_grants
--   where table_name = 'mcp_tool_claims';
-- Only service_role, postgres and supabase_admin should appear.
