-- Founder OS directory read scope for public listing rows.
-- EXPLICIT RELEASE REVIEW: replaces the table-level select grant on
-- public.mcp_tools with a column list that omits submitter_email. It removes a
-- public read of submitters' addresses and changes no data.
-- Postgres cannot revoke one column out of a table-level grant, so the grant is
-- revoked and re-issued over every column except submitter_email. The
-- application selects named columns only; there is no select("*") on
-- public.mcp_tools anywhere in trackmcp-nextjs/src.
-- service_role keeps its full table grant: the server reads the address when a
-- claim has to be checked.

revoke select on public.mcp_tools from anon, authenticated;

grant select (
  id,
  repo_name,
  description,
  github_url,
  stars,
  language,
  topics,
  status,
  last_updated,
  created_at,
  updated_at,
  is_valid,
  category,
  meta_description,
  wants_featured,
  submission_attribution,
  claimed_at,
  claim_method,
  ingest_source
) on public.mcp_tools to anon, authenticated;

grant select on public.mcp_tools to service_role;
