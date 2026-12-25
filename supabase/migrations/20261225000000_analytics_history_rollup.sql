-- The analytics handler read up to 100,000 event rows into the process to
-- compute four numbers: first-seen per account, the previous period's accounts,
-- weekly distinct account counts, and two counts. On a 1 vCPU instance that
-- working set is what pushed the process into its heap ceiling and took the
-- service down every few minutes.
--
-- This returns the same answers as aggregates. Nothing row-level leaves the
-- database, and the result is bounded by the number of distinct accounts in the
-- workspace, not by the number of events.
create or replace function public.trackmcp_analytics_history_rollup(
  p_workspace_id text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_previous_start timestamptz,
  p_identity_version text
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with scoped as (
    select
      case
        when account_identity_source = 'resolver'
         and account_key is not null
         and account_key <> ''
        then coalesce(nullif(account_identity_version, ''), p_identity_version) || ':' || account_key
        else null
      end as identity_key,
      started_at,
      event_type,
      mcp_method
    from public.trackmcp_events
    where workspace_id = p_workspace_id
      and observation_source = 'server'
  )
  select jsonb_build_object(
    'first_seen', coalesce((
      select jsonb_object_agg(identity_key, first_seen)
      from (
        select identity_key, min(started_at) as first_seen
        from scoped
        where identity_key is not null
        group by identity_key
      ) f
    ), '{}'::jsonb),
    'previous_accounts', coalesce((
      select jsonb_agg(distinct identity_key)
      from scoped
      where identity_key is not null
        and started_at >= p_previous_start
        and started_at < p_period_start
    ), '[]'::jsonb),
    'previous_tool_calls', (
      select count(*)
      from scoped
      where event_type = 'tool_call'
        and started_at >= p_previous_start
        and started_at < p_period_start
    ),
    'current_week_accounts', coalesce((
      select jsonb_object_agg(week_start, accounts)
      from (
        select to_char(date_trunc('week', started_at at time zone 'UTC'), 'YYYY-MM-DD') as week_start,
               count(distinct identity_key) as accounts
        from scoped
        where identity_key is not null
          and started_at >= p_period_start
          and started_at <= p_period_end
        group by 1
      ) w
    ), '{}'::jsonb),
    'previous_protocol_by_method', coalesce((
      select jsonb_object_agg(mcp_method, n)
      from (
        select mcp_method, count(*) as n
        from scoped
        where event_type = 'protocol'
          and mcp_method is not null
          and started_at >= p_previous_start
          and started_at < p_period_start
        group by mcp_method
      ) p
    ), '{}'::jsonb)
  );
$$;

comment on function public.trackmcp_analytics_history_rollup(text, timestamptz, timestamptz, timestamptz, text) is
  'Aggregates the analytics history scan in the database. Replaces a 100k-row read that dominated the request working set.';
