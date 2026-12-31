-- Founder OS claimed-listing surface.
-- EXPLICIT RELEASE REVIEW: adds one public column carrying the GitHub login of
-- the account that claimed a listing, so the public page can show an owned
-- listing as owned. It exposes no address, no account id and no evidence, and
-- the login is only published when the claim itself carries one.

alter table public.mcp_tools
  add column if not exists claimed_by_login text;

comment on column public.mcp_tools.claimed_by_login is
  'GitHub login of the claiming account; null when the claim has no GitHub login behind it';

-- Claims written before this column existed keep their login in
-- mcp_tool_claims, which stays service_role only. Copy the login across so the
-- public surface is not blank for them.
update public.mcp_tools t
set claimed_by_login = c.github_login
from public.mcp_tool_claims c
where c.tool_id = t.id
  and c.github_login is not null
  and t.claimed_at is not null
  and t.claimed_by_login is null;

-- The anon grant on this table is a column list, so a new column stays invisible
-- to the public key until it is named here.
grant select (claimed_by_login) on public.mcp_tools to anon, authenticated;
