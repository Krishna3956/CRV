-- Ownership claims for directory listings.
--
-- A listing is claimed when the signed-in person proves they control the
-- repository. Verification is recorded on the row (so reads stay one query)
-- and every claim is also written to an audit table.
--
-- Additive only: existing rows keep claimed_at = null, and every claim read
-- treats a null as "unclaimed".

alter table public.mcp_tools
  add column if not exists claimed_by uuid,
  add column if not exists claimed_at timestamptz,
  add column if not exists claim_method text,
  add column if not exists claim_github_login text,
  add column if not exists owner_notified_at timestamptz,
  add column if not exists ingest_source text;

create index if not exists idx_mcp_tools_claimed_at
  on public.mcp_tools (claimed_at)
  where claimed_at is not null;

create index if not exists idx_mcp_tools_claimed_by
  on public.mcp_tools (claimed_by)
  where claimed_by is not null;

create table if not exists public.mcp_tool_claims (
  id uuid primary key default gen_random_uuid(),
  tool_id uuid not null references public.mcp_tools(id) on delete cascade,
  user_id uuid not null,
  method text not null,
  github_login text,
  evidence jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_tool_claims_tool on public.mcp_tool_claims (tool_id);
create index if not exists idx_mcp_tool_claims_user on public.mcp_tool_claims (user_id);
create index if not exists idx_mcp_tool_claims_created on public.mcp_tool_claims (created_at desc);

alter table public.mcp_tool_claims disable row level security;
grant select, insert on public.mcp_tool_claims to service_role;

comment on column public.mcp_tools.claimed_by is 'Supabase auth user that proved control of the repository';
comment on column public.mcp_tools.claim_method is 'github_owner | submitter_email | repo_file';
comment on column public.mcp_tools.owner_notified_at is 'When the owner was told the listing exists and given the claim link';
comment on column public.mcp_tools.ingest_source is 'human_submission | crawler | import; crawler rows never trigger mail to the founder';
