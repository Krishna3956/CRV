-- Store the raw utm_source token in the activation funnel instead of a fixed
-- whitelist, so a new channel never needs a migration.
-- REVIEW ONLY: apply manually in an approved environment.
-- The token is bounded to 1-64 characters of [a-z0-9._-]; it is not free text
-- and carries no personal data. Matches ACTIVATION_SOURCE_PATTERN in
-- trackmcp-nextjs/src/lib/activation/event-contract.ts.

alter table public.trackmcp_activation_funnel_events
  drop constraint if exists trackmcp_activation_funnel_events_source_check;

alter table public.trackmcp_activation_funnel_events
  add constraint trackmcp_activation_funnel_events_source_check
  check (source ~ '^[a-z0-9._-]{1,64}$');
