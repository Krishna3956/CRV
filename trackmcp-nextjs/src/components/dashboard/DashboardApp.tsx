"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Blocks,
  CalendarDays,
  Check,
  ChevronRight,
  Clipboard,
  ExternalLink,
  FileText,
  FileWarning,
  Gauge,
  Info,
  KeyRound,
  LayoutGrid,
  ListChecks,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  Settings2,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  Analytics,
  ToolQualityInsufficientReason,
  ToolQualityResponse,
} from "@/lib/telemetry/analytics-types";
import type { AlertDeliveryAttempt, AlertIncident } from "@/lib/alerts/types";
import { TrackMCPLogo } from "@/components/TrackMCPLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DemoIntegrationCta } from "@/components/dashboard/DemoIntegrationCta";
import { TraceExplorer } from "@/components/dashboard/TraceExplorer";
import {
  TOOL_QUALITY_MIN_CATALOG_CALLS,
  TOOL_QUALITY_MIN_SEGMENT_CALLS,
  TOOL_QUALITY_MIN_TOOL_CALLS,
  TOOL_QUALITY_MIN_WORKFLOW_TERMINALS,
} from "@/lib/telemetry/tool-quality";
import { trackActivationEvent } from "@/lib/marketing-analytics";

type Workspace = { id: string; name: string; slug: string };
type Key = {
  id: string;
  name: string;
  key_prefix: string;
  revoked_at: string | null;
  created_at: string;
  last_used_at?: string | null;
  service_scope?: string | null;
  environment_scope?: string | null;
};
type KeyCreationOptions = {
  serviceScope?: string;
  environmentScope?: string;
};
type SetupDetails = { first_name: string; last_name: string };
type DataMode = "my" | "example";
type AlertLoadState =
  | "idle"
  | "loading"
  | "ready"
  | "unavailable"
  | "unauthorized"
  | "error";
type ActionQueueLoadState = "idle" | "loading" | "ready" | "unauthorized" | "error";
type ActionQueueItem = {
  id: string;
  status: "open" | "acknowledged" | "snoozed" | "resolved";
  severity: "info" | "warn" | "error";
  title: string;
  rule_key: string;
  evidence: Record<string, unknown>;
};
export type View =
  | "overview"
  | "journeys"
  | "capabilities"
  | "resources"
  | "quality"
  | "issues"
  | "clients"
  | "evidence"
  | "setup";

type NavAccent = "blue" | "teal" | "violet" | "amber" | "coral" | "slate" | "green";
type NavItem = { id: View; label: string; icon: LucideIcon; accent: NavAccent };
const primaryNav: NavItem[] = [
  { id: "overview", label: "Overview", icon: BarChart3, accent: "blue" },
  { id: "clients", label: "Who's using it", icon: Users, accent: "teal" },
  { id: "capabilities", label: "What they're doing", icon: Blocks, accent: "teal" },
  { id: "resources", label: "Resources & prompts", icon: FileText, accent: "teal" },
];
const outcomeNav: NavItem[] = [
  { id: "journeys", label: "The journey", icon: Route, accent: "green" },
  { id: "quality", label: "Did it work", icon: ShieldCheck, accent: "green" },
];
const investigationNav: NavItem[] = [
  { id: "issues", label: "What's broken", icon: AlertTriangle, accent: "coral" },
  { id: "evidence", label: "Evidence", icon: Search, accent: "slate" },
];
const configureNav: NavItem[] = [
  { id: "setup", label: "Setup", icon: Settings2, accent: "amber" },
];
const allNav = primaryNav.concat(outcomeNav, investigationNav, configureNav);
const demoNav = primaryNav.concat(outcomeNav, investigationNav, configureNav);
const viewLabels: Record<View, string> = Object.fromEntries(
  allNav.map((item) => [item.id, item.label]),
) as Record<View, string>;
const legacyViewMap: Record<string, View> = {
  journey: "journeys",
  workflows: "journeys",
  outcomes: "journeys",
  capability: "capabilities",
  tools: "capabilities",
  catalog: "capabilities",
  resources: "resources",
  "resource-prompts": "resources",
  "tool-quality": "quality",
  reliability: "quality",
  issue: "issues",
  intent: "issues",
  people: "clients",
  clients: "clients",
  traces: "evidence",
  trace: "evidence",
  settings: "setup",
  releases: "setup",
};
const validViews = new Set<View>(allNav.map((item) => item.id));
const fmt = (value: number) => value.toLocaleString();
const plural = (value: number, one: string, many: string) => `${fmt(value)} ${value === 1 ? one : many}`;
const formatTransport = (value: string) => value === "streamable_http" ? "Streamable HTTP" : value === "stdio" ? "stdio" : value === "sse" ? "SSE" : value === "custom" ? "Custom" : "Unknown";
const fmtObservedAt = (value: string) => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "unknown";
};
const fmtWeekLabel = (value: string) => {
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed)
    ? new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(parsed))
    : value;
};
const humanizeCapability = (value: string) => {
  const acronyms = new Set(["api", "csv", "http", "mcp", "otel", "sdk", "sse", "url"]);
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (acronyms.has(lower) || /^v\d+$/i.test(word)) return word.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
};
const percent = (value: number | null) =>
  value === null || !Number.isFinite(value) ? "N/A" : Math.round(value * 100) + "%";

const EXAMPLE_SERVER = {
  name: "QuickBooks Finance MCP",
  description:
    "An illustrative finance server for looking up invoices, running reports, and exporting data.",
};

const EXAMPLE_EVIDENCE_STEPS = [
  { time: "10:42:00", action: "Session started", detail: "Claude Desktop connected", status: "Observed" },
  { time: "10:42:01", action: "find_invoice", detail: "Invoice #1048 found", status: "Success" },
  { time: "10:42:03", action: "create_report", detail: "A/R summary requested", status: "Success" },
  { time: "10:42:04", action: "Workflow completed", detail: "Explicit outcome reported", status: "Completed" },
];

const EXAMPLE_PERIOD_DAYS = 30;
const EXAMPLE_END_DATE = "2026-11-05";

function distribute(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const positiveWeights = weights.map((weight) => Math.max(0, weight));
  const weightTotal = positiveWeights.reduce((sum, weight) => sum + weight, 0);
  if (weightTotal === 0) return weights.map((_, index) => index === 0 ? total : 0);

  const exact = positiveWeights.map((weight) => (total * weight) / weightTotal);
  const values = exact.map(Math.floor);
  const remaining = total - values.reduce((sum, value) => sum + value, 0);
  const remainders = exact
    .map((value, index) => ({ index, fraction: value - values[index] }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let index = 0; index < remaining; index += 1) values[remainders[index].index] += 1;
  return values;
}

function exampleTimeline(days: number, events: number, calls: number, errors: number) {
  const weights = Array.from({ length: days }, (_, index) => {
    const weeklyCycle = 0.84 + ((index * 7 + 3) % 11) * 0.035;
    const weekdayLift = index % 7 === 1 || index % 7 === 2 ? 1.12 : 1;
    return weeklyCycle * weekdayLift;
  });
  const eventCounts = distribute(events, weights);
  const callCounts = distribute(calls, weights);
  const errorCounts = distribute(errors, weights);
  const [year, month, date] = EXAMPLE_END_DATE.split("-").map(Number);
  const end = Date.UTC(year, month - 1, date);
  return weights.map((_, index) => {
    const day = new Date(end - (days - index - 1) * 24 * 60 * 60 * 1000);
    return {
      date: day.toISOString().slice(0, 10),
      events: eventCounts[index],
      calls: callCounts[index],
      errors: errorCounts[index],
    };
  });
}

const EXAMPLE_SCENARIO = {
  protocol_families: [
    { family: "tasks" as const, observations: 8600 },
    { family: "sampling" as const, observations: 2740 },
    { family: "completion" as const, observations: 1860 },
    { family: "elicitation" as const, observations: 940 },
    { family: "subscriptions" as const, observations: 2260 },
    { family: "resources" as const, observations: 14880 },
    { family: "prompts" as const, observations: 6540 },
  ],
  catalog_events: 4200,
  sessions: 8420,
  workflow_associated_calls: 62900,
  account_groups: 1820,
  previous_account_groups: 1540,
  tools: [
    { name: "find_invoice", description: "Find an invoice by customer, reference, or date.", calls: 18420, errors: 281, avg_ms: 220, p50_ms: 180, p95_ms: 480 },
    { name: "run_query", description: "Run a bounded finance query against the connected ledger.", calls: 15780, errors: 362, avg_ms: 640, p50_ms: 520, p95_ms: 1420 },
    { name: "get_customer_balance", description: "Retrieve the current balance for a customer account.", calls: 12640, errors: 190, avg_ms: 280, p50_ms: 230, p95_ms: 650 },
    { name: "create_report", description: "Create an accounts-receivable summary report.", calls: 10860, errors: 324, avg_ms: 420, p50_ms: 360, p95_ms: 920 },
    { name: "list_accounts", description: "List customer accounts available to the connected user.", calls: 8490, errors: 146, avg_ms: 190, p50_ms: 150, p95_ms: 390 },
    { name: "export_csv", description: "Export the selected report rows as CSV.", calls: 6740, errors: 172, avg_ms: 300, p50_ms: 260, p95_ms: 610 },
    { name: "search_vendor", description: "Search the vendor directory by name or tax identifier.", calls: 4820, errors: 121, avg_ms: 250, p50_ms: 205, p95_ms: 570 },
    { name: "reconcile_transactions", description: "Compare ledger entries with imported bank transactions.", calls: 2960, errors: 112, avg_ms: 780, p50_ms: 640, p95_ms: 1810 },
    { name: "forecast_cash_flow", description: "Build a short-term cash-flow forecast from open items.", calls: 1940, errors: 98, avg_ms: 910, p50_ms: 760, p95_ms: 2200 },
    { name: "get_payment_status", description: "Check the status of a payment by reference.", calls: 1220, errors: 58, avg_ms: 310, p50_ms: 260, p95_ms: 720 },
    { name: "bulk_export", description: "Prepare a bounded bulk export for a selected reporting period.", calls: 720, errors: 50, avg_ms: 1280, p50_ms: 940, p95_ms: 3400 },
    { name: "sync_vendor_payments", description: "Synchronize vendor payment status for a selected account.", calls: 370, errors: 32, avg_ms: 490, p50_ms: 410, p95_ms: 1040 },
  ],
  clients: [
    { name: "Claude", weight: 18420 },
    { name: "Claude Code", weight: 13210 },
    { name: "Cursor", weight: 11860 },
    { name: "ChatGPT", weight: 10200 },
    { name: "ChatGPT Enterprise", weight: 7100 },
    { name: "Gemini CLI", weight: 5100 },
    { name: "Gemini", weight: 4600 },
    { name: "VS Code Copilot", weight: 3600 },
    { name: "Windsurf", weight: 2700 },
    { name: "Cline", weight: 1850 },
    { name: "Roo Code", weight: 1370 },
    { name: "Continue", weight: 1050 },
    { name: "Zed AI", weight: 820 },
    { name: "Goose", weight: 650 },
    { name: "OpenHands", weight: 540 },
    { name: "JetBrains AI", weight: 440 },
    { name: "Sourcegraph Cody", weight: 350 },
    { name: "Other observed", weight: 700 },
    { name: "Unrecognized", weight: 400 },
  ],
  outcomes: [
    { name: "invoice_lookup", started: 6800, completed: 5700, failed: 360 },
    { name: "report_creation", started: 4900, completed: 3700, failed: 480 },
    { name: "account_balance", started: 5900, completed: 4700, failed: 290 },
    { name: "finance_export", started: 3300, completed: 2315, failed: 350 },
  ],
};

const EXAMPLE_TOOL_CALLS = EXAMPLE_SCENARIO.tools.reduce((sum, tool) => sum + tool.calls, 0);
const EXAMPLE_TOOL_ERRORS = EXAMPLE_SCENARIO.tools.reduce((sum, tool) => sum + tool.errors, 0);
const EXAMPLE_PROTOCOL_EVENTS = EXAMPLE_SCENARIO.protocol_families.reduce((sum, family) => sum + family.observations, 0);
const EXAMPLE_TOTAL_EVENTS = EXAMPLE_TOOL_CALLS + EXAMPLE_PROTOCOL_EVENTS + EXAMPLE_SCENARIO.catalog_events;
const EXAMPLE_ADVERTISED_TOOLS = EXAMPLE_SCENARIO.tools.length + 2;
const EXAMPLE_ACCOUNT_GROUPS = EXAMPLE_SCENARIO.account_groups;
const EXAMPLE_COMPLETED = EXAMPLE_SCENARIO.outcomes.reduce((sum, outcome) => sum + outcome.completed, 0);
const EXAMPLE_FAILED = EXAMPLE_SCENARIO.outcomes.reduce((sum, outcome) => sum + outcome.failed, 0);
const EXAMPLE_WORKFLOW_STARTS = EXAMPLE_SCENARIO.outcomes.reduce((sum, outcome) => sum + outcome.started, 0);

const EXAMPLE_ALERT_INCIDENTS: AlertIncident[] = [
  {
    id: "example-incident-latency",
    workspace_id: "example-workspace",
    alert_id: "example-alert-latency",
    identity: "example-latency-regression",
    metric: "p95_latency_regression",
    state: "firing",
    severity: "warning",
    scope: { tool_name: "run_query", environment: "production" },
    data_status: "sufficient",
    baseline: { numerator: 3900, denominator: 3900, value: 860, window: { start: "2026-10-15T00:00:00.000Z", end: "2026-10-22T00:00:00.000Z" } },
    comparison: { numerator: 1500, denominator: 1500, value: 1420, window: { start: "2026-10-22T00:00:00.000Z", end: "2026-10-29T00:00:00.000Z" } },
    threshold: { warning_delta_ms: 100, critical_delta_ms: 250, warning_multiple: 1.5, critical_multiple: 2 },
    reasons: [],
    evidence: { baseline_p95_ms: 860, comparison_p95_ms: 1420 },
    first_seen_at: "2026-10-22T11:30:00.000Z",
    last_seen_at: "2026-10-29T10:42:00.000Z",
    acknowledged_at: null,
    resolved_at: null,
    suppressed_reason: null,
    recovery: null,
    last_delivered_at: null,
    revision: 1,
  },
  {
    id: "example-incident-errors",
    workspace_id: "example-workspace",
    alert_id: "example-alert-errors",
    identity: "example-error-regression",
    metric: "tool_error_rate_spike",
    state: "resolved",
    severity: "warning",
    scope: { tool_name: "create_report", environment: "production" },
    data_status: "sufficient",
    baseline: { numerator: 55, denominator: 2200, value: 0.025, window: { start: "2026-10-15T00:00:00.000Z", end: "2026-10-22T00:00:00.000Z" } },
    comparison: { numerator: 154, denominator: 1100, value: 0.14, window: { start: "2026-10-22T00:00:00.000Z", end: "2026-10-29T00:00:00.000Z" } },
    threshold: { warning_delta: 0.1, critical_delta: 0.2 },
    reasons: [],
    evidence: { recovery_confirmed: true },
    first_seen_at: "2026-10-22T08:15:00.000Z",
    last_seen_at: "2026-10-29T16:20:00.000Z",
    acknowledged_at: null,
    resolved_at: "2026-10-30T17:00:00.000Z",
    suppressed_reason: null,
    recovery: { recovered_at: "2026-10-30T17:00:00.000Z", value: 0.03 },
    last_delivered_at: "2026-10-22T08:20:00.000Z",
    revision: 2,
  },
  {
    id: "example-incident-volume",
    workspace_id: "example-workspace",
    alert_id: "example-alert-volume",
    identity: "example-volume-insufficient",
    metric: "workflow_completion_drop",
    state: "insufficient_data",
    severity: null,
    scope: { tool_name: "sync_vendor_payments", environment: "production" },
    data_status: "insufficient_data",
    baseline: null,
    comparison: null,
    threshold: { minimum_workflow_starts: 20 },
    reasons: ["below_minimum_volume"],
    evidence: { workflow_starts: 8 },
    first_seen_at: "2026-11-02T09:10:00.000Z",
    last_seen_at: "2026-11-02T09:10:00.000Z",
    acknowledged_at: null,
    resolved_at: null,
    suppressed_reason: null,
    recovery: null,
    revision: 1,
  },
  {
    id: "example-incident-suppressed",
    workspace_id: "example-workspace",
    alert_id: "example-alert-suppressed",
    identity: "example-suppressed-retry",
    metric: "retry_loop_spike",
    state: "suppressed",
    severity: "warning",
    scope: { tool_name: "find_invoice", environment: "production" },
    data_status: "sufficient",
    baseline: { numerator: 120, denominator: 4000, value: 0.03, window: { start: "2026-10-15T00:00:00.000Z", end: "2026-10-22T00:00:00.000Z" } },
    comparison: { numerator: 180, denominator: 1300, value: 180 / 1300, window: { start: "2026-10-22T00:00:00.000Z", end: "2026-10-29T00:00:00.000Z" } },
    threshold: { warning_delta: 0.1, warning_multiple: 1.5 },
    reasons: [],
    evidence: { cooldown_hours: 6 },
    first_seen_at: "2026-10-22T12:00:00.000Z",
    last_seen_at: "2026-10-22T12:00:00.000Z",
    acknowledged_at: null,
    resolved_at: null,
    suppressed_reason: "Cooldown active after a recent notification",
    recovery: null,
    revision: 1,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function parseAlertIncidents(value: unknown): AlertIncident[] {
  if (!isRecord(value) || !Array.isArray(value.data)) return [];
  return value.data.filter(isRecord).slice(0, 100) as AlertIncident[];
}

function incidentStateLabel(state: AlertIncident["state"]): string {
  switch (state) {
    case "firing":
      return "Firing regression";
    case "resolved":
      return "Resolved";
    case "insufficient_data":
      return "Insufficient evidence";
    case "invalid_configuration":
      return "Configuration needs attention";
    case "suppressed":
      return "Suppressed";
    default:
      return "Awaiting confirmation";
  }
}

function metricLabel(metric: AlertIncident["metric"]): string {
  return metric
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function summaryLabel(summary: AlertIncident["comparison"], metric?: AlertIncident["metric"]): string {
  if (!summary) return "Unavailable";
  const value = metric === "p95_latency_regression"
    ? summary.value === null || !Number.isFinite(summary.value) ? "N/A" : `${fmt(summary.value)} ms`
    : summary.value === null || !Number.isFinite(summary.value) ? "N/A" : percent(summary.value);
  return `${summary.numerator}/${summary.denominator} (${value})`;
}

function thresholdLabel(threshold: AlertIncident["threshold"]): string {
  const entries = Object.entries(threshold).slice(0, 4);
  return entries.length
    ? entries.map(([key, value]) => `${key.replaceAll("_", " ")}: ${value}`).join(" · ")
    : "Not provided";
}

function incidentVolumeLabel(incident: AlertIncident): string {
  const affected = incident.affected_volume;
  const eligible = incident.eligible_volume ?? incident.comparison?.denominator;
  if (typeof affected === "number" && typeof eligible === "number") {
    return `${fmt(affected)} observed affected · ${fmt(eligible)} eligible comparison volume`;
  }
  if (typeof affected === "number") return `${fmt(affected)} observed affected volume`;
  return typeof eligible === "number"
    ? `${fmt(eligible)} eligible comparison volume`
    : "Not provided by the API";
}

function incidentDateLabel(value: string | null): string {
  if (!value) return "Unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function normalizeView(
  value: string | null,
  fallback: View = "overview",
): View {
  const mapped = value && legacyViewMap[value] ? legacyViewMap[value] : value;
  return mapped && validViews.has(mapped as View) ? (mapped as View) : fallback;
}

function readRouteState(preferred: View = "overview") {
  const params = new URLSearchParams(window.location.search);
  const legacyTrace = params.get("view") === "trace";
  const rawView = legacyTrace
    ? "evidence"
    : params.get("view") ||
      (window.location.pathname === "/dashboard/traces"
        ? "evidence"
        : preferred);
  const rawData = params.get("data");
  const dataMode: DataMode =
    rawData === "example" || rawData === "sample" ? "example" : "my";
  const view = normalizeView(rawView, preferred);
  const origin = normalizeView(params.get("origin"), "evidence");
  const selected =
    (dataMode === "my" || dataMode === "example") &&
    (legacyTrace || view === "evidence") &&
    Boolean(params.get("session_id") || params.get("correlation_handle"));
  return {
    view,
    range: ["7", "30", "90"].includes(params.get("range") || "")
      ? params.get("range") || "30"
      : params.get("from") && params.get("to")
        ? `custom:${params.get("from")}:${params.get("to")}`
        : "30",
    dataMode,
    sessionId: selected ? params.get("session_id") : null,
    correlationHandle: selected ? params.get("correlation_handle") : null,
    origin,
    incidentId:
      dataMode === "my" && view === "evidence"
        ? params.get("incident_id")
        : null,
  };
}

function writeRouteState(
  view: View,
  range: string,
  dataMode: DataMode,
  sessionId: string | null = null,
  correlationHandle: string | null = null,
  origin: View = "evidence",
  replace = false,
  incidentId: string | null = null,
) {
  const params = new URLSearchParams();
  if (sessionId || correlationHandle) {
    params.set("view", "trace");
    if (sessionId) params.set("session_id", sessionId);
    if (correlationHandle) params.set("correlation_handle", correlationHandle);
    if (origin !== "evidence") params.set("origin", origin);
  } else if (incidentId && view === "evidence" && dataMode === "my") {
    params.set("view", "evidence");
    params.set("incident_id", incidentId);
  } else if (view !== "overview") {
    params.set("view", view);
  }
  if (range.startsWith("custom:")) {
    const [, from, to] = range.split(":");
    if (from && to) {
      params.set("range", "custom");
      params.set("from", from);
      params.set("to", to);
    }
  } else if (range !== "30") params.set("range", range);
  params.set("data", dataMode);
  const path =
    view === "evidence" && !sessionId && !correlationHandle
      ? "/dashboard/traces"
      : "/dashboard";
  const query = params.toString();
  window.history[replace ? "replaceState" : "pushState"](
    {},
    "",
    path + (query ? "?" + query : ""),
  );
}

const EXAMPLE_ANALYTICS: Analytics = {
  range_days: EXAMPLE_PERIOD_DAYS,
  total_events: EXAMPLE_TOTAL_EVENTS,
  protocol_events: EXAMPLE_PROTOCOL_EVENTS,
  catalog_events: EXAMPLE_SCENARIO.catalog_events,
  protocol_versions: ["2025-11-25", "2025-06-18"],
  services: ["quickbooks-finance-mcp"],
  environments: ["production"],
  deployment_summary: { observed_deployments: 18, linked_events: 8640, limitation: "Count-only deployment linkage derived from telemetry; deployment names, IDs, and release health are not exposed here." },
  account_summary: {
    observed_account_keys: 2480,
    active_account_keys: EXAMPLE_ACCOUNT_GROUPS,
    active_account_keys_7d: 1160,
    returning_account_keys: 1120,
    account_activity_bands: { one_event: 410, repeat: 820, high_activity: 590 },
    eligible_events: 18200,
    resolver_linked_events: 16420,
    unresolved_events: 1780,
    resolver_coverage: 16420 / 18200,
    limitation: "Observed resolver-linked account keys are privacy-safe dimensions, not named customers or unique people.",
  },
  protocol_signals: { notification: 6200, progress: 9300, cancelled: 840, catalog_changed: 2100, resource_changed: 600, subscription_started: 740, subscription_stopped: 720, observed_events: 20500 },
  protocol_family_activity: EXAMPLE_SCENARIO.protocol_families,
  protocol_family_outcomes: [
    { family: "tasks", observations: 8600, requests: 4300, responses: 4300, matched: 3900, matched_advertised: 3650, matched_without_advertisement: 200, matched_unknown: 50, completed: 3140, errors: 180, input_required: 550, unknown: 30, capability_advertised: true },
    { family: "sampling", observations: 2740, requests: 1370, responses: 1370, matched: 1220, matched_advertised: 1090, matched_without_advertisement: 90, matched_unknown: 40, completed: 1040, errors: 90, input_required: 80, unknown: 10, capability_advertised: true },
    { family: "completion", observations: 1860, requests: 930, responses: 930, matched: 850, matched_advertised: 0, matched_without_advertisement: 0, matched_unknown: 850, completed: 740, errors: 26, input_required: 74, unknown: 10, capability_advertised: null },
  ],
  protocol_family_outcome_source: "event_window",
  interaction_surfaces: {
    resources: { events: 14880, methods: ["resources/list", "resources/read"], entity_count: 1860, entity_identity: "sha256_hash_count", entity_analytics: { status: "available", read_events: 10320, successful_reads: 9800, failed_reads: 360, input_required_reads: 160, transport_breakdown: [{ transport: "streamable_http", read_events: 10320, successful_reads: 9800, failed_reads: 360 }] } },
    prompts: { events: 6540, methods: ["prompts/list", "prompts/get"], entity_count: 48, entity_identity: "sha256_hash_count", entity_analytics: { status: "available", read_events: 4790, successful_reads: 4520, failed_reads: 190, input_required_reads: 80, transport_breakdown: [{ transport: "streamable_http", read_events: 4790, successful_reads: 4520, failed_reads: 190 }] } },
  },
  transports: ["streamable_http"],
  methods: ["tools/list", "tools/call"],
  tool_calls: EXAMPLE_TOOL_CALLS,
  sessions: EXAMPLE_SCENARIO.sessions,
  errors: EXAMPLE_TOOL_ERRORS,
  completion_rate: EXAMPLE_COMPLETED / EXAMPLE_WORKFLOW_STARTS,
  completion_source: "workflow_events",
  correlation_quality: "session_id",
  correlation_handle_source: "issued",
  funnel: {
    connections: EXAMPLE_SCENARIO.sessions,
    discovered_tools: EXAMPLE_ADVERTISED_TOOLS,
    tool_calls: EXAMPLE_TOOL_CALLS,
    successful_calls: EXAMPLE_TOOL_CALLS - EXAMPLE_TOOL_ERRORS,
  },
  tool_adoption: { advertised: EXAMPLE_ADVERTISED_TOOLS, observed: EXAMPLE_SCENARIO.tools.length, breadth: EXAMPLE_SCENARIO.tools.length / EXAMPLE_ADVERTISED_TOOLS, unused: 2 },
  intent_sources: {
    context_parameter: 50976,
    external_callback: 16992,
    fallback: 8496,
    missing: 8496,
  },
  missing_capabilities: [
    { name: "bulk_export_archive", reports: 126 },
    { name: "schedule_recurring_reconciliation", reports: 84 },
  ],
  timeline: exampleTimeline(EXAMPLE_PERIOD_DAYS, EXAMPLE_TOTAL_EVENTS, EXAMPLE_TOOL_CALLS, EXAMPLE_TOOL_ERRORS),
  clients: distribute(EXAMPLE_TOOL_CALLS, EXAMPLE_SCENARIO.clients.map((client) => client.weight)).map((calls, index) => ({
    name: EXAMPLE_SCENARIO.clients[index].name,
    calls,
  })),
  tools: EXAMPLE_SCENARIO.tools.map((tool) => ({
    ...tool,
    error_rate: tool.errors / tool.calls,
    latency_sample_count: tool.calls,
    discovered: true,
  })),
  catalog_tools: [
    ...EXAMPLE_SCENARIO.tools.map(({ name, description }) => ({ name, description, tool_description_hash: null, schema_hash: null })),
    { name: "bulk_export_archive", description: "Archive a full historical export for compliance review.", tool_description_hash: null, schema_hash: null },
    { name: "schedule_recurring_reconciliation", description: "Schedule recurring ledger reconciliation.", tool_description_hash: null, schema_hash: null },
  ],
  catalog_versions: [
    {
      id: "example-catalog-2026-10-15",
      server_id: "example-finance-server",
      environment_id: "example-production",
      transport: "streamable_http",
      catalog_kind: "tools",
      item_count: 13,
      item_name_hashes: Array.from({ length: 13 }, (_, index) => String(index + 1).padStart(64, "0")),
      item_uri_hashes: [],
      snapshot_hash: "1".repeat(64),
      previous_snapshot_id: null,
      complete: true,
      truncated: false,
      diff: { status: "initial" },
      discovered_at: "2026-11-02T08:00:00.000Z",
      previous_snapshot: null,
      previous_snapshot_status: "not_requested",
    },
    {
      id: "example-catalog-2026-10-29",
      server_id: "example-finance-server",
      environment_id: "example-production",
      transport: "streamable_http",
      catalog_kind: "tools",
      item_count: 14,
      item_name_hashes: Array.from({ length: 14 }, (_, index) => String(index + 2).padStart(64, "0")),
      item_uri_hashes: [],
      snapshot_hash: "2".repeat(64),
      previous_snapshot_id: "example-catalog-2026-10-15",
      complete: true,
      truncated: false,
      diff: { status: "computed", added_name_count: 2, removed_name_count: 1 },
      discovered_at: "2026-11-04T08:00:00.000Z",
      previous_snapshot: {
        id: "example-catalog-2026-10-15",
        version: null,
        observed_at: "2026-11-02T08:00:00.000Z",
        transport: "streamable_http",
        catalog_kind: "tools",
        item_count: 13,
        item_name_hashes: Array.from({ length: 13 }, (_, index) => String(index + 1).padStart(64, "0")),
        item_uri_hashes: [],
        complete: true,
        truncated: false,
        diff: { status: "initial" },
      },
      previous_snapshot_status: "available",
    },
  ],
  catalog_version_status: "available",
  catalog_snapshot_summary: {
    versions: 2,
    changed_versions: 1,
    diff_computed: 1,
    truncated_versions: 0,
    page_bounded: false,
    limitation: "Illustrative complete catalog snapshots; item identities remain hashed.",
    notification_correlations: [
      { kind: "tools", notifications: 1200, matched_notifications: 1120, ambiguous_notifications: 25, unmatched_notifications: 55, snapshots: 2, match_window_ms: 60000, status: "available" },
      { kind: "resources", notifications: 400, matched_notifications: 360, ambiguous_notifications: 10, unmatched_notifications: 30, snapshots: 2, match_window_ms: 60000, status: "available" },
      { kind: "resource_templates", notifications: 300, matched_notifications: 260, ambiguous_notifications: 8, unmatched_notifications: 32, snapshots: 2, match_window_ms: 60000, status: "available" },
      { kind: "prompts", notifications: 200, matched_notifications: 180, ambiguous_notifications: 5, unmatched_notifications: 15, snapshots: 2, match_window_ms: 60000, status: "available" },
    ],
  },
  unused_tools: ["bulk_export_archive", "schedule_recurring_reconciliation"],
  workflows: [
    {
      session_id: "example-session-1",
      client_name: "Claude",
      calls: 8,
      tools: ["find_invoice", "create_report"],
      started_at: "2026-11-05T10:42:00Z",
      duration_ms: 3680,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-2",
      client_name: "Cursor",
      calls: 6,
      tools: ["run_query", "export_csv"],
      started_at: "2026-11-05T10:18:00Z",
      duration_ms: 9200,
      completed: false,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-3",
      client_name: "ChatGPT",
      calls: 11,
      tools: ["find_invoice", "create_report"],
      started_at: "2026-11-04T16:12:00Z",
      duration_ms: 6410,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-4",
      client_name: "Gemini",
      calls: 9,
      tools: ["get_customer_balance", "list_accounts"],
      started_at: "2026-11-04T13:08:00Z",
      duration_ms: 5120,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-5",
      client_name: "Claude",
      calls: 14,
      tools: ["run_query", "create_report", "export_csv"],
      started_at: "2026-11-03T09:24:00Z",
      duration_ms: 11800,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-6",
      client_name: "ChatGPT",
      calls: 5,
      tools: ["find_invoice", "get_customer_balance"],
      started_at: "2026-11-02T15:40:00Z",
      duration_ms: 2890,
      completed: false,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-7",
      client_name: "Claude Code",
      calls: 18,
      tools: ["run_query", "reconcile_transactions", "create_report"],
      started_at: "2026-11-02T12:30:00Z",
      duration_ms: 14300,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-8",
      client_name: "VS Code Copilot",
      calls: 7,
      tools: ["find_invoice", "get_payment_status"],
      started_at: "2026-11-01T16:05:00Z",
      duration_ms: 4280,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-9",
      client_name: "Windsurf",
      calls: 12,
      tools: ["create_report", "export_csv"],
      started_at: "2026-10-31T11:18:00Z",
      duration_ms: 10100,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-10",
      client_name: "Gemini CLI",
      calls: 9,
      tools: ["forecast_cash_flow", "get_customer_balance"],
      started_at: "2026-10-30T09:42:00Z",
      duration_ms: 7560,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-11",
      client_name: "Cline",
      calls: 5,
      tools: ["sync_vendor_payments", "search_vendor"],
      started_at: "2026-10-29T14:25:00Z",
      duration_ms: 5820,
      completed: false,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
    {
      session_id: "example-session-12",
      client_name: "OpenHands",
      calls: 14,
      tools: ["list_accounts", "search_vendor", "get_customer_balance"],
      started_at: "2026-10-28T08:55:00Z",
      duration_ms: 9350,
      completed: true,
      completion_source: "workflow_events",
      correlation_quality: "session_id",
    },
  ],
  outcomes: EXAMPLE_SCENARIO.outcomes.map((outcome) => ({
    ...outcome,
    unresolved: outcome.started - outcome.completed - outcome.failed,
  })),
  insights: [
    {
      level: "warn",
      title: "run_query has the slowest observed tail latency",
      detail: `The 95th-percentile duration is ${EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "run_query")?.p95_ms} ms across ${fmt(EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "run_query")?.calls ?? 0)} observed calls. Compare slow sessions before changing query behavior.`,
      metric: `p95 ${((EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "run_query")?.p95_ms ?? 0) / 1000).toFixed(2)}s`,
      affected_volume: EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "run_query")?.calls,
      confidence: "high",
      suggested_action: "Inspect slow run_query sessions and compare their query shapes.",
    },
    {
      level: "warn",
      title: "create_report has an elevated error rate",
      detail:
        `${fmt(EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.errors ?? 0)} of ${fmt(EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.calls ?? 0)} observed report requests returned an error. Compare the failed sessions with the report inputs before changing the tool.`,
      metric: `error rate ${percent((EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.errors ?? 0) / (EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.calls ?? 1))}`,
      affected_volume: EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.errors,
      eligible_volume: EXAMPLE_SCENARIO.tools.find((tool) => tool.name === "create_report")?.calls,
      confidence: "high",
      suggested_action: "Review representative create_report failures and error classes.",
    },
    {
      level: "info",
      title: "Two advertised capabilities are not observed",
      detail:
        "The catalog advertises bulk_export_archive and schedule_recurring_reconciliation, but neither was called in this period. Check whether those capabilities are discoverable and useful to users.",
      metric: `${EXAMPLE_ADVERTISED_TOOLS - EXAMPLE_SCENARIO.tools.length} unused of ${EXAMPLE_ADVERTISED_TOOLS} advertised`,
      confidence: "medium",
      suggested_action: "Ask users whether the two unused capabilities solve a current task.",
    },
    {
      level: "info",
      title: "Invoice lookup is the most common business task",
      detail:
        "Invoice lookup has the largest explicit workflow-start count. Use Evidence to inspect representative sessions and their reported terminal states.",
      metric: `${fmt(EXAMPLE_SCENARIO.outcomes.find((outcome) => outcome.name === "invoice_lookup")?.started ?? 0)} workflow starts`,
      affected_volume: EXAMPLE_SCENARIO.outcomes.find((outcome) => outcome.name === "invoice_lookup")?.started,
      confidence: "high",
      suggested_action: "Open an invoice lookup session and inspect its reported outcome.",
    },
  ],
};

const EXAMPLE_QUALITY: ToolQualityResponse = {
  range_days: EXAMPLE_PERIOD_DAYS,
  source_event_count: EXAMPLE_TOTAL_EVENTS,
  truncated: false,
  tool_paths: [],
  advertised_but_unused: [],
  catalog_comparisons: [],
  insights: [],
  tools: EXAMPLE_ANALYTICS.tools.map((tool) => ({
    name: tool.name,
    observed: {
      call_count: tool.calls,
      successful_call_count: tool.calls - tool.errors,
      failed_call_count: tool.errors,
      known_outcome_call_count: tool.calls,
      inspectable_successful_result_count: tool.calls - tool.errors,
      empty_result_count: Math.round((tool.calls - tool.errors) * 0.035),
      known_retry_call_count: tool.calls,
      retry_call_count: Math.round(tool.calls * 0.03),
      non_retry_call_count: tool.calls - Math.round(tool.calls * 0.03),
      observed_repeat_call_count: Math.round(tool.calls * 0.18),
      session_count: Math.round(EXAMPLE_SCENARIO.sessions * tool.calls / EXAMPLE_TOOL_CALLS),
      associated_workflow_call_count: Math.round(EXAMPLE_SCENARIO.workflow_associated_calls * tool.calls / EXAMPLE_TOOL_CALLS),
    },
    metrics: {
      tool_call_share: tool.calls / EXAMPLE_TOOL_CALLS,
      error_rate: tool.error_rate,
      observable_empty_result_rate: 0.04,
      retry_rate: 0.03,
      observed_repeat_call_rate: 0.18,
    },
    catalog_snapshots: [],
    trace_session_ids: ["example-session-1", "example-session-2", "example-session-3"],
    completion_association: {
      explicit_workflow_count: Math.round(EXAMPLE_WORKFLOW_STARTS * tool.calls / EXAMPLE_TOOL_CALLS),
      terminal_workflow_count: Math.round((EXAMPLE_COMPLETED + EXAMPLE_FAILED) * tool.calls / EXAMPLE_TOOL_CALLS),
      explicitly_started_count: Math.round(EXAMPLE_WORKFLOW_STARTS * tool.calls / EXAMPLE_TOOL_CALLS),
      explicitly_completed_count: Math.round(EXAMPLE_COMPLETED * tool.calls / EXAMPLE_TOOL_CALLS),
      completion_rate: EXAMPLE_WORKFLOW_STARTS ? EXAMPLE_COMPLETED / EXAMPLE_WORKFLOW_STARTS : null,
      status: "not_flagged",
      insufficient_data: [],
    },
    breakdowns: { clients: [], intent_sources: [] },
    insufficient_data: [],
  })),
};

function exampleAnalytics(days: number): Analytics {
  const ratio = days / 30;
  const scale = (value: number) => Math.max(0, Math.round(value * ratio));
  const toolCalls = scale(EXAMPLE_TOOL_CALLS);
  const toolErrors = scale(EXAMPLE_TOOL_ERRORS);
  const activeAccounts = scale(EXAMPLE_ACCOUNT_GROUPS);
  const tools = EXAMPLE_SCENARIO.tools.map((tool, index) => {
    const calls = distribute(toolCalls, EXAMPLE_SCENARIO.tools.map((entry) => entry.calls))[index];
    const errors = distribute(toolErrors, EXAMPLE_SCENARIO.tools.map((entry) => entry.errors))[index];
    return { ...tool, calls, errors, error_rate: calls ? errors / calls : 0, latency_sample_count: calls, discovered: true };
  });
  const clients = distribute(toolCalls, EXAMPLE_SCENARIO.clients.map((client) => client.weight)).map((calls, index) => ({
    name: EXAMPLE_SCENARIO.clients[index].name,
    calls,
  }));
  const intentSourceNames = Object.keys(EXAMPLE_ANALYTICS.intent_sources) as Array<keyof Analytics["intent_sources"]>;
  const intentSourceCounts = distribute(toolCalls, intentSourceNames.map((source) => EXAMPLE_ANALYTICS.intent_sources[source]));
  const intentSources = Object.fromEntries(intentSourceNames.map((source, index) => [source, intentSourceCounts[index]])) as Analytics["intent_sources"];
  const outcomes = EXAMPLE_SCENARIO.outcomes.map((outcome) => {
    const started = scale(outcome.started);
    const completed = scale(outcome.completed);
    const failed = scale(outcome.failed);
    return { ...outcome, started, completed, failed, unresolved: started - completed - failed };
  });
  const outcomeTotals = outcomes.reduce((totals, outcome) => ({
    started: totals.started + outcome.started,
    completed: totals.completed + outcome.completed,
    failed: totals.failed + outcome.failed,
    unresolved: totals.unresolved + outcome.unresolved,
  }), { started: 0, completed: 0, failed: 0, unresolved: 0 });
  const adoptionBands = distribute(activeAccounts, [410, 570, 570, 270]);
  const activeBands = distribute(activeAccounts, [410, 820, 590]);
  const weekCount = Math.ceil(days / 7);
  const [endYear, endMonth, endDate] = EXAMPLE_END_DATE.split("-").map(Number);
  const rangeEnd = Date.UTC(endYear, endMonth - 1, endDate);
  const rangeEndExclusive = rangeEnd + 24 * 60 * 60 * 1000;
  const rangeStart = rangeEnd - (days - 1) * 24 * 60 * 60 * 1000;
  const weeklyStarts = Array.from({ length: weekCount }, (_, index) => new Date(rangeStart + index * 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const weeks = Array.from({ length: weekCount }, (_, index) => 0.8 + ((index * 7 + 3) % 11) * 0.035);
  const scaleGrowth = [
    ...weeklyStarts.map((period_start, index) => ({
      period_start,
      active_accounts: Math.max(1, Math.round(activeAccounts * (0.42 + 0.58 * ((index + 1) / weekCount)))),
    })),
  ];
  const resourceReads = scale(8940);
  const resourceRetries = scale(1380);
  const resourceObservations = resourceReads + resourceRetries;
  const promptCalls = scale(4320);
  const promptRetries = scale(470);
  const promptObservations = promptCalls + promptRetries;
  const resourceOutcomes = {
    interactions: resourceReads,
    complete: scale(8320),
    stalled: scale(242),
    errored: scale(301),
  };
  const promptOutcomes = {
    interactions: promptCalls,
    complete: scale(4020),
    stalled: scale(120),
    errored: scale(135),
  };
  const resourceOutcomeUnknown = resourceReads - resourceOutcomes.complete - resourceOutcomes.stalled - resourceOutcomes.errored;
  const promptOutcomeUnknown = promptCalls - promptOutcomes.complete - promptOutcomes.stalled - promptOutcomes.errored;
  const journeyInteractions = scale(EXAMPLE_SCENARIO.sessions);
  const journeyPaths = [
    { path: ["find_invoice", "create_report"], interactions: scale(2550) },
    { path: ["run_query", "export_csv"], interactions: scale(1980) },
    { path: ["get_customer_balance", "list_accounts"], interactions: scale(1120) },
    { path: ["search_vendor", "get_payment_status"], interactions: scale(840) },
  ].map((item) => ({ ...item, share: journeyInteractions ? item.interactions / journeyInteractions : null }));
  const trendsByTool = tools.flatMap((tool) => {
    const callCounts = distribute(tool.calls, weeks);
    const errorCounts = distribute(tool.errors, weeks);
    return weeklyStarts.map((period_start, index) => ({
      period_start,
      tool_name: tool.name,
      calls: callCounts[index],
      errors: errorCounts[index],
    }));
  });
  const accountEligibleEvents = scale(18200);
  const accountLinkedEvents = scale(16420);
  const catalogCorrelationCounts = distribute(scale(2100), [1200, 400, 300, 200]);
  const catalogCorrelations = (EXAMPLE_ANALYTICS.catalog_snapshot_summary?.notification_correlations ?? []).map((item, index) => {
    const notifications = catalogCorrelationCounts[index];
    const matched = distribute(notifications, [item.matched_notifications, item.ambiguous_notifications, item.unmatched_notifications]);
    return { ...item, notifications, matched_notifications: matched[0], ambiguous_notifications: matched[1], unmatched_notifications: matched[2] };
  });
  const examplePeople: NonNullable<Analytics["who_is_using_it"]> = {
    active_accounts: activeAccounts,
    previous_period_active_accounts: scale(EXAMPLE_SCENARIO.previous_account_groups),
    new_accounts: Math.max(0, activeAccounts - scale(1120)),
    returning_accounts: scale(1120),
    classification_status: "available",
    growth: scaleGrowth,
    client_breakdown: clients.map((client) => ({
      ...client,
      share: toolCalls ? client.calls / toolCalls : null,
      identity_source: client.name === "Unrecognized" ? "unrecognized" as const : "self_reported" as const,
    })),
    top_accounts: [
      { rank: 1, activity_count: scale(14800), active_days: Math.min(days, 30), identity_source: "resolver" },
      { rank: 2, activity_count: scale(11800), active_days: Math.min(days, 29), identity_source: "resolver" },
      { rank: 3, activity_count: scale(9400), active_days: Math.min(days, 28), identity_source: "resolver" },
      { rank: 4, activity_count: scale(7200), active_days: Math.min(days, 27), identity_source: "resolver" },
      { rank: 5, activity_count: scale(5600), active_days: Math.min(days, 26), identity_source: "resolver" },
    ],
    identity_coverage: accountEligibleEvents ? accountLinkedEvents / accountEligibleEvents : null,
    limitation: "Illustrative account activity is resolver-linked and privacy-safe; it is not a count of people or named customers.",
  };
  const exampleCapabilityActivity: NonNullable<Analytics["capability_activity"]> = {
    total_calls: toolCalls,
    previous_period_calls: scale(74280),
    overall_error_rate: toolCalls ? toolErrors / toolCalls : null,
    avg_tools_used_per_account: 6.8,
    advertised_tools: EXAMPLE_ADVERTISED_TOOLS,
    adoption_distribution: [
      { bucket: "1 tool", accounts: adoptionBands[0] },
      { bucket: "2-3 tools", accounts: adoptionBands[1] },
      { bucket: "4-6 tools", accounts: adoptionBands[2] },
      { bucket: "7+ tools", accounts: adoptionBands[3] },
    ],
    trend: trendsByTool.map(({ period_start, tool_name, calls }) => ({ period_start, tool_name, calls })),
    reliability: tools.map((tool) => ({
      tool_name: tool.name,
      calls: tool.calls,
      error_rate: tool.error_rate,
      input_required_rate: tool.name === "run_query" ? 0.08 : tool.name === "create_report" ? 0.06 : 0.025,
      p95_ms: tool.p95_ms,
    })),
    tool_details: tools.map((tool) => ({
      tool_name: tool.name,
      calls: tool.calls,
      error_rate: tool.error_rate,
      p95_ms: tool.p95_ms,
      top_accounts: distribute(tool.calls, [0.31, 0.22, 0.14, 0.33]).slice(0, 3).map((calls, index) => ({ rank: index + 1, calls })),
      trend: trendsByTool.filter((trend) => trend.tool_name === tool.name).map(({ period_start, calls, errors }) => ({ period_start, calls, errors })),
    })),
    limitation: "Illustrative tool activity is a bounded example, not workspace telemetry; account rankings are intentionally anonymous.",
  };
  const exampleResourcePromptActivity: NonNullable<Analytics["resource_prompt_activity"]> = {
    resource_reads: resourceReads,
    prompt_calls: promptCalls,
    resource_observations: resourceObservations,
    prompt_observations: promptObservations,
    previous_period_resource_reads: scale(8140),
    previous_period_prompt_calls: scale(3980),
    resource_completion_rate: resourceReads ? resourceOutcomes.complete / resourceReads : null,
    resource_stall_rate: resourceReads ? resourceOutcomes.stalled / resourceReads : null,
    resource_error_rate: resourceReads ? resourceOutcomes.errored / resourceReads : null,
    prompt_completion_rate: promptCalls ? promptOutcomes.complete / promptCalls : null,
    prompt_stall_rate: promptCalls ? promptOutcomes.stalled / promptCalls : null,
    prompt_error_rate: promptCalls ? promptOutcomes.errored / promptCalls : null,
    outcomes: [
      { kind: "resource", ...resourceOutcomes, unknown: resourceOutcomeUnknown, linked_retry_count: resourceRetries },
      { kind: "prompt", ...promptOutcomes, unknown: promptOutcomeUnknown, linked_retry_count: promptRetries },
    ],
    resource_breakdown: [
      { name: "resources/read", calls: resourceReads, share: 1, completion_rate: resourceReads ? resourceOutcomes.complete / resourceReads : null, stall_rate: resourceReads ? resourceOutcomes.stalled / resourceReads : null, error_rate: resourceReads ? resourceOutcomes.errored / resourceReads : null, unknown_rate: resourceReads ? resourceOutcomeUnknown / resourceReads : null },
    ],
    prompt_breakdown: [
      { name: "prompts/get", calls: promptCalls, share: 1, completion_rate: promptCalls ? promptOutcomes.complete / promptCalls : null, stall_rate: promptCalls ? promptOutcomes.stalled / promptCalls : null, error_rate: promptCalls ? promptOutcomes.errored / promptCalls : null, unknown_rate: promptCalls ? promptOutcomeUnknown / promptCalls : null },
    ],
    trend: weeklyStarts.flatMap((period_start, index) => [
      { period_start, kind: "resource" as const, name: "resources/read", calls: distribute(resourceReads, weeks)[index] },
      { period_start, kind: "prompt" as const, name: "prompts/get", calls: distribute(promptCalls, weeks)[index] },
    ]),
    limitation: "Illustrative resource and prompt observations expose method-level evidence only; content and arguments are not shown.",
  };
  return {
    ...EXAMPLE_ANALYTICS,
    range_days: days,
    total_events: toolCalls + scale(EXAMPLE_PROTOCOL_EVENTS) + scale(EXAMPLE_SCENARIO.catalog_events),
    protocol_events: scale(EXAMPLE_PROTOCOL_EVENTS),
    catalog_events: scale(EXAMPLE_SCENARIO.catalog_events),
    tool_calls: toolCalls,
    sessions: scale(EXAMPLE_ANALYTICS.sessions),
    errors: toolErrors,
    clients,
    tools,
    timeline: exampleTimeline(days, toolCalls + scale(EXAMPLE_PROTOCOL_EVENTS) + scale(EXAMPLE_SCENARIO.catalog_events), toolCalls, toolErrors),
    outcomes,
    workflows: EXAMPLE_ANALYTICS.workflows.filter((workflow) => {
      const startedAt = Date.parse(workflow.started_at);
      return startedAt >= rangeStart && startedAt < rangeEndExclusive;
    }),
    completion_rate: outcomeTotals.started ? outcomeTotals.completed / outcomeTotals.started : null,
    funnel: { connections: scale(EXAMPLE_SCENARIO.sessions), discovered_tools: EXAMPLE_ADVERTISED_TOOLS, tool_calls: toolCalls, successful_calls: toolCalls - toolErrors },
    tool_adoption: { advertised: EXAMPLE_ADVERTISED_TOOLS, observed: tools.filter((tool) => tool.calls > 0).length, breadth: tools.length / EXAMPLE_ADVERTISED_TOOLS, unused: EXAMPLE_ADVERTISED_TOOLS - tools.length },
    insights: tools.length ? [
      { level: "warn", title: "run_query has the slowest observed tail latency", detail: `The 95th-percentile duration is 1,420 ms across ${fmt(tools.find((tool) => tool.name === "run_query")?.calls ?? 0)} calls. Compare slow sessions before changing query behavior.`, metric: "p95 1.42s", affected_volume: tools.find((tool) => tool.name === "run_query")?.calls, confidence: "high", suggested_action: "Inspect slow run_query sessions and compare their query shapes." },
      { level: "warn", title: "create_report has an elevated error rate", detail: `${fmt(tools.find((tool) => tool.name === "create_report")?.errors ?? 0)} of ${fmt(tools.find((tool) => tool.name === "create_report")?.calls ?? 0)} observed report requests returned an error.`, metric: `error rate ${percent(tools.find((tool) => tool.name === "create_report")?.error_rate ?? null)}`, affected_volume: tools.find((tool) => tool.name === "create_report")?.errors, eligible_volume: tools.find((tool) => tool.name === "create_report")?.calls, confidence: "high", suggested_action: "Review representative create_report failures and error classes." },
      { level: "info", title: "Two advertised capabilities are not observed", detail: "The catalog advertises bulk_export_archive and schedule_recurring_reconciliation, but neither was called in this period.", metric: `${EXAMPLE_ADVERTISED_TOOLS - tools.length} unused of ${EXAMPLE_ADVERTISED_TOOLS} advertised`, confidence: "medium", suggested_action: "Ask users whether the two unused capabilities solve a current task." },
      { level: "info", title: "Invoice lookup is the most common business task", detail: "Invoice lookup has the largest explicit workflow-start count. Use Evidence to inspect representative sessions and their reported terminal states.", metric: `${fmt(outcomes[0]?.started ?? 0)} workflow starts`, affected_volume: outcomes[0]?.started, confidence: "high", suggested_action: "Open an invoice lookup session and inspect its reported outcome." },
    ] : [],
    account_summary: {
      ...EXAMPLE_ANALYTICS.account_summary!,
      observed_account_keys: scale(2480),
      active_account_keys: activeAccounts,
      active_account_keys_7d: Math.min(activeAccounts, 1160),
      returning_account_keys: scale(1120),
      account_activity_bands: { one_event: activeBands[0], repeat: activeBands[1], high_activity: activeBands[2] },
      eligible_events: accountEligibleEvents,
      resolver_linked_events: accountLinkedEvents,
      unresolved_events: accountEligibleEvents - accountLinkedEvents,
      resolver_coverage: accountEligibleEvents ? accountLinkedEvents / accountEligibleEvents : null,
    },
    deployment_summary: { ...EXAMPLE_ANALYTICS.deployment_summary!, observed_deployments: scale(18), linked_events: scale(8640) },
    protocol_signals: {
      notification: scale(6200), progress: scale(9300), cancelled: scale(840), catalog_changed: scale(2100), resource_changed: scale(600), subscription_started: scale(740), subscription_stopped: scale(720),
      observed_events: scale(6200) + scale(9300) + scale(840) + scale(2100) + scale(600) + scale(740) + scale(720),
    },
    protocol_family_activity: EXAMPLE_ANALYTICS.protocol_family_activity?.map((item) => ({ ...item, observations: scale(item.observations) })),
    protocol_family_outcomes: EXAMPLE_ANALYTICS.protocol_family_outcomes?.map((item) => {
      const observations = scale(item.observations);
      const requests = Math.min(observations, scale(item.requests));
      const responses = observations - requests;
      const matched = Math.min(requests, responses, scale(item.matched));
      const negotiated = distribute(matched, [item.matched_advertised, item.matched_without_advertisement, item.matched_unknown]);
      const resultStates = distribute(matched, [item.completed, item.errors, item.input_required, item.unknown]);
      return {
        ...item,
        observations,
        requests,
        responses,
        matched,
        matched_advertised: negotiated[0],
        matched_without_advertisement: negotiated[1],
        matched_unknown: negotiated[2],
        completed: resultStates[0],
        errors: resultStates[1],
        input_required: resultStates[2],
        unknown: resultStates[3],
      };
    }),
    catalog_snapshot_summary: EXAMPLE_ANALYTICS.catalog_snapshot_summary
      ? { ...EXAMPLE_ANALYTICS.catalog_snapshot_summary, notification_correlations: catalogCorrelations }
      : undefined,
    interaction_surfaces: {
      resources: { ...EXAMPLE_ANALYTICS.interaction_surfaces!.resources, events: resourceObservations + scale(4560), entity_count: scale(1860), entity_analytics: { ...EXAMPLE_ANALYTICS.interaction_surfaces!.resources.entity_analytics, read_events: resourceObservations, successful_reads: distribute(resourceObservations, [9800, 360, 160])[0], failed_reads: distribute(resourceObservations, [9800, 360, 160])[1], input_required_reads: distribute(resourceObservations, [9800, 360, 160])[2], transport_breakdown: [{ transport: "streamable_http", read_events: resourceObservations, successful_reads: distribute(resourceObservations, [9800, 360, 160])[0], failed_reads: distribute(resourceObservations, [9800, 360, 160])[1] }] } },
      prompts: { ...EXAMPLE_ANALYTICS.interaction_surfaces!.prompts, events: promptObservations + scale(1750), entity_count: scale(48), entity_analytics: { ...EXAMPLE_ANALYTICS.interaction_surfaces!.prompts.entity_analytics, read_events: promptObservations, successful_reads: distribute(promptObservations, [4520, 190, 80])[0], failed_reads: distribute(promptObservations, [4520, 190, 80])[1], input_required_reads: distribute(promptObservations, [4520, 190, 80])[2], transport_breakdown: [{ transport: "streamable_http", read_events: promptObservations, successful_reads: distribute(promptObservations, [4520, 190, 80])[0], failed_reads: distribute(promptObservations, [4520, 190, 80])[1] }] } },
    },
    intent_sources: intentSources,
    who_is_using_it: examplePeople,
    capability_activity: exampleCapabilityActivity,
    resource_prompt_activity: exampleResourcePromptActivity,
    journey_activity: {
      interaction_count: journeyInteractions,
      typical_journey_length: 4,
      stalled_interactions: scale(800),
      resumed_after_stall: scale(520),
      common_paths: journeyPaths,
      drop_off: [
        { path: ["run_query", "export_csv"], interactions: scale(460), terminal_evidence: "input_required" },
        { path: ["find_invoice", "create_report"], interactions: scale(295), terminal_evidence: "explicit_error" },
      ],
      funnel: [
        { step: "find_invoice", reached: scale(5800), share: journeyInteractions ? scale(5800) / journeyInteractions : null },
        { step: "create_report", reached: scale(4200), share: journeyInteractions ? scale(4200) / journeyInteractions : null },
        { step: "export_csv", reached: scale(2300), share: journeyInteractions ? scale(2300) / journeyInteractions : null },
      ],
      stall_retry: [
        { step: "find_invoice", interactions: scale(520), status: "resumed" },
        { step: "run_query", interactions: scale(280), status: "not_observed" },
      ],
      limitation: "Illustrative journeys are bounded server-observed interaction paths, not claims about a customer’s complete business task.",
    },
    outcome_activity: {
      completed: outcomeTotals.completed,
      failed: outcomeTotals.failed,
      pending: scale(2400),
      unknown: scale(605),
      not_observable: 0,
      completion_rate: outcomeTotals.completed + outcomeTotals.failed ? outcomeTotals.completed / (outcomeTotals.completed + outcomeTotals.failed) : null,
      error_rate: outcomeTotals.completed + outcomeTotals.failed ? outcomeTotals.failed / (outcomeTotals.completed + outcomeTotals.failed) : null,
      task_states: { working: scale(1600), input_required: scale(800), completed: outcomeTotals.completed, failed: outcomeTotals.failed, cancelled: 0, expired: 0, unknown: scale(605) },
      trend: weeklyStarts.map((period_start, index) => ({
        period_start,
        completed: distribute(outcomeTotals.completed, weeks)[index],
        failed: distribute(outcomeTotals.failed, weeks)[index],
        unknown: distribute(scale(605), weeks)[index],
        pending: distribute(scale(2400), weeks)[index],
      })),
      limitation: "Only explicit outcome evidence counts as completion; unknown and not-observable states remain visible.",
    },
    issue_activity: {
      actionable_signals: 4,
      high_confidence_signals: 3,
      affected_volume: scale(15780 + 324),
      suggested_actions: 4,
      limitation: "Illustrative signals are examples of investigation prompts, not confirmed failures in your workspace.",
    },
  };
}
function exampleQuality(days: number): ToolQualityResponse {
  const analytics = exampleAnalytics(days);
  const scale = (value: number) => Math.max(0, Math.round(value * days / EXAMPLE_PERIOD_DAYS));
  const started = analytics.outcomes.reduce((total, item) => total + item.started, 0);
  const completed = analytics.outcomes.reduce((total, item) => total + item.completed, 0);
  const failed = analytics.outcomes.reduce((total, item) => total + item.failed, 0);
  const workflowCounts = distribute(started, analytics.tools.map((tool) => tool.calls));
  const completedCounts = distribute(completed, analytics.tools.map((tool) => tool.calls));
  const failedCounts = distribute(failed, analytics.tools.map((tool) => tool.calls));
  const sessionCounts = distribute(analytics.sessions, analytics.tools.map((tool) => tool.calls));
  const workflowCallCounts = distribute(scale(EXAMPLE_SCENARIO.workflow_associated_calls), analytics.tools.map((tool) => tool.calls));
  const clientWeights = analytics.clients.map((client) => client.calls);
  const intentSources = Object.entries(analytics.intent_sources) as Array<[keyof Analytics["intent_sources"], number]>;

  return {
    ...EXAMPLE_QUALITY,
    range_days: days,
    source_event_count: analytics.total_events,
    advertised_but_unused: analytics.unused_tools.map((name) => ({ name, description_hash: null, schema_hash: null, observed_at: `${EXAMPLE_END_DATE}T23:59:00.000Z` })),
    tool_paths: (analytics.journey_activity?.common_paths ?? []).map((path) => {
      const terminalWorkflowCount = Math.round(path.interactions * (started ? (completed + failed) / started : 0));
      const completedWorkflowCount = Math.round(path.interactions * (started ? completed / started : 0));
      const completion_rate = path.interactions ? completedWorkflowCount / path.interactions : null;
      return {
        path: path.path,
        associated_call_count: path.interactions * path.path.length,
        started_workflow_count: path.interactions,
        terminal_workflow_count: terminalWorkflowCount,
        completed_workflow_count: completedWorkflowCount,
        completion_rate,
        status: completion_rate !== null && completion_rate < 0.75 ? "associated_with_low_explicit_completion" as const : "not_flagged" as const,
        insufficient_data: [],
      };
    }),
    tools: analytics.tools.map((tool, index) => {
      const successful = tool.calls - tool.errors;
      const emptyResults = Math.round(successful * 0.035);
      const retries = Math.round(tool.calls * 0.03);
      const repeats = Math.round(tool.calls * 0.18);
      const clientCalls = distribute(tool.calls, clientWeights);
      const clientErrors = distribute(tool.errors, clientCalls);
      const clientSessions = distribute(sessionCounts[index], clientCalls);
      const sourceCalls = distribute(tool.calls, intentSources.map(([, count]) => count));
      const sourceErrors = distribute(tool.errors, sourceCalls);
      const sourceSessions = distribute(sessionCounts[index], sourceCalls);
      const explicitWorkflows = workflowCounts[index];
      const terminalWorkflows = completedCounts[index] + failedCounts[index];
      const completedWorkflows = completedCounts[index];
      return {
        name: tool.name,
        observed: {
          call_count: tool.calls,
          successful_call_count: successful,
          failed_call_count: tool.errors,
          known_outcome_call_count: tool.calls,
          inspectable_successful_result_count: successful,
          empty_result_count: emptyResults,
          known_retry_call_count: tool.calls,
          retry_call_count: retries,
          non_retry_call_count: tool.calls - retries,
          observed_repeat_call_count: repeats,
          session_count: sessionCounts[index],
          associated_workflow_call_count: workflowCallCounts[index],
        },
        metrics: {
          tool_call_share: analytics.tool_calls ? tool.calls / analytics.tool_calls : null,
          error_rate: tool.calls ? tool.errors / tool.calls : null,
          observable_empty_result_rate: successful ? emptyResults / successful : null,
          retry_rate: tool.calls ? retries / tool.calls : null,
          observed_repeat_call_rate: tool.calls ? repeats / tool.calls : null,
        },
        catalog_snapshots: [],
        trace_session_ids: analytics.workflows.slice(0, 3).map((workflow) => workflow.session_id),
        completion_association: {
          explicit_workflow_count: explicitWorkflows,
          terminal_workflow_count: terminalWorkflows,
          explicitly_started_count: explicitWorkflows,
          explicitly_completed_count: completedWorkflows,
          completion_rate: explicitWorkflows ? completedWorkflows / explicitWorkflows : null,
          status: "not_flagged",
          insufficient_data: [],
        },
        breakdowns: {
          clients: analytics.clients.map((client, clientIndex) => ({
            value: client.name,
            call_count: clientCalls[clientIndex],
            session_count: clientSessions[clientIndex],
            tool_call_share: tool.calls ? clientCalls[clientIndex] / tool.calls : null,
            error_rate: clientCalls[clientIndex] ? clientErrors[clientIndex] / clientCalls[clientIndex] : null,
            insufficient_data: [],
          })),
          intent_sources: intentSources.map(([source], sourceIndex) => ({
            value: source,
            call_count: sourceCalls[sourceIndex],
            session_count: sourceSessions[sourceIndex],
            tool_call_share: tool.calls ? sourceCalls[sourceIndex] / tool.calls : null,
            error_rate: sourceCalls[sourceIndex] ? sourceErrors[sourceIndex] / sourceCalls[sourceIndex] : null,
            insufficient_data: [],
          })),
        },
        insufficient_data: [],
      };
    }),
  };
}

export function DashboardApp({
  displayName,
  workspace,
  workspaces,
  keys,
  analytics,
  toolQuality,
  newKey,
  working,
  error,
  initialView = "overview",
  sampleOnly = false,
  preview = false,
  controlledView,
  onViewChange,
  onGenerateKey,
  onRevokeKey,
  onRotateKey,
  onDismissKey,
  onRefresh,
  onCreateWorkspace,
  onSelectWorkspace,
  onSignOut,
  dataLoading = false,
}: {
  displayName: string;
  workspace: Workspace | null;
  workspaces: Workspace[];
  keys: Key[];
  analytics: Analytics | null;
  toolQuality: ToolQualityResponse | null;
  newKey: string;
  working: boolean;
  error: string;
  initialView?: "overview" | "traces";
  sampleOnly?: boolean;
  preview?: boolean;
  controlledView?: View;
  onViewChange?: (view: View) => void;
  onGenerateKey: (options?: KeyCreationOptions) => void;
  onRevokeKey: (id: string) => void;
  onRotateKey: (id: string) => void;
  onDismissKey: () => void;
  onRefresh: (days?: string) => Promise<{ total_events: number | null; services?: string[] } | void>;
  onCreateWorkspace: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSignOut: () => void;
  dataLoading?: boolean;
}) {
  const [internalView, setInternalView] = useState<View>(
    initialView === "traces" ? "evidence" : "overview",
  );
  const [routeReady, setRouteReady] = useState(sampleOnly);
  const [range, setRange] = useState("30");
  const [dataMode, setDataModeState] = useState<DataMode>(sampleOnly ? "example" : "my");
  const [traceSessionId, setTraceSessionId] = useState<string | null>(null);
  const [traceCorrelationHandle, setTraceCorrelationHandle] = useState<
    string | null
  >(null);
  const [traceOrigin, setTraceOrigin] = useState<View>("evidence");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [incidentId, setIncidentId] = useState<string | null>(null);
  const [alertIncidents, setAlertIncidents] = useState<AlertIncident[]>([]);
  const [alertLoadState, setAlertLoadState] =
    useState<AlertLoadState>("idle");
  const [alertError, setAlertError] = useState("");
  const [alertLoadedKey, setAlertLoadedKey] = useState<string | null>(null);
  const [alertReloadToken, setAlertReloadToken] = useState(0);
  const [actionQueue, setActionQueue] = useState<ActionQueueItem[]>([]);
  const [actionQueueLoadState, setActionQueueLoadState] = useState<ActionQueueLoadState>("idle");
  const [actionQueueError, setActionQueueError] = useState("");
  const [actionQueueMutation, setActionQueueMutation] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activityCheck, setActivityCheck] = useState<{ status: "idle" | "checking" | "found" | "none" | "error"; count: number | null; at: string | null; message?: string; server?: string | null }>({ status: "idle", count: null, at: null, server: null });
  const runActivityCheck = async (server?: string) => {
    if (activityCheck.status === "checking") return;
    setActivityCheck({ status: "checking", count: null, at: null, server: server ?? null });
    const at = new Date().toLocaleTimeString();
    try {
      const result = await onRefresh(range);
      const services = result && Array.isArray(result.services) ? result.services : [];
      if (server) {
        const seen = services.some((name) => name.trim().toLowerCase() === server.trim().toLowerCase());
        setActivityCheck({ status: seen ? "found" : "none", count: null, at, server });
        return;
      }
      const count = result && typeof result.total_events === "number" ? result.total_events : null;
      if (count === null) setActivityCheck({ status: "error", count: null, at, message: "The check finished without a count. Try again." });
      else setActivityCheck({ status: count > 0 ? "found" : "none", count, at });
    } catch (reason) {
      setActivityCheck({ status: "error", count: null, at, server: server ?? null, message: reason instanceof Error ? reason.message : "Could not check for server activity." });
    }
  };
  const view = controlledView ?? internalView;
  const hasActiveKey = keys.some((key) => !key.revoked_at);
  const isExample = dataMode === "example";
  // Example data is scaled from the selected period, but a custom range is not
  // a day count. Without this guard the demo numbers came out as NaN.
  const examplePeriodDays = (() => {
    const days = Number(range);
    return Number.isFinite(days) && days > 0 ? days : 30;
  })();
  const displayedAnalytics = isExample
    ? exampleAnalytics(examplePeriodDays)
    : analytics;
  const displayedQuality = isExample
    ? exampleQuality(examplePeriodDays)
    : toolQuality;
  const workspaceId = workspace?.id || null;
  const alertScopeKey = `${dataMode}:${workspaceId || "none"}:${hasActiveKey}:${alertReloadToken}`;
  const alertsAvailable = dataMode === "my" && workspaceId !== null && hasActiveKey;
  const alertScopeLoaded = alertsAvailable && alertLoadedKey === alertScopeKey;
  const visibleAlertIncidents = isExample
    ? EXAMPLE_ALERT_INCIDENTS
    : alertScopeLoaded
      ? alertIncidents
      : [];
  const visibleAlertLoadState: AlertLoadState = isExample
    ? "ready"
    : !alertsAvailable
      ? "unavailable"
      : alertScopeLoaded
        ? alertLoadState
        : "loading";
  // "Waiting for a first event" may only appear when the workspace has never
  // received one. A key name is a label someone typed, not a fact about the
  // server: the SDK's `service` option is free text and does not have to match
  // it, and an older unused key can sit next to the key that is actually
  // sending. Both cases told people their setup had failed while their events
  // were already counted in the aggregates on the same page.
  const pendingServer = (() => {
    if (isExample || dataMode !== "my" || !workspace || !analytics) return null;
    if (analytics.total_events > 0) return null;
    const unused = keys
      .filter((key) => !key.revoked_at && !key.last_used_at && typeof key.service_scope === "string" && key.service_scope.trim())
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return unused.length ? unused[0].service_scope!.trim() : null;
  })();
  const zeroEventState = Boolean(
    workspace &&
    hasActiveKey &&
    !isExample &&
    analytics &&
    analytics.total_events === 0,
  );

  useEffect(() => {
    const applyRoute = () => {
      if (sampleOnly) {
        setDataModeState("example");
        setTraceSessionId(null);
        setTraceCorrelationHandle(null);
        setIncidentId(null);
        setRouteReady(true);
        return;
      }
      const state = readRouteState(
        initialView === "traces" ? "evidence" : "overview",
      );
      setInternalView(state.view);
      setRange(state.range);
      setDataModeState(state.dataMode);
      setTraceSessionId(state.sessionId);
      setTraceCorrelationHandle(state.correlationHandle);
      setTraceOrigin(state.origin);
      setIncidentId(state.incidentId);
      setRouteReady(true);
    };
    const timer = window.setTimeout(applyRoute, 0);
    window.addEventListener("popstate", applyRoute);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", applyRoute);
    };
  }, [initialView, sampleOnly]);

  useEffect(() => {
    const controller = new AbortController();
    if (!routeReady || dataMode === "example" || workspaceId === null || !hasActiveKey) {
      return () => controller.abort();
    }

    fetch(`/api/v1/alert-incidents?limit=50&workspace_id=${encodeURIComponent(workspaceId)}`, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          setAlertIncidents([]);
          setAlertLoadedKey(alertScopeKey);
          setAlertLoadState("unauthorized");
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load regression incidents.");
        }
        const payload: unknown = await response.json();
        setAlertIncidents(parseAlertIncidents(payload));
        setAlertLoadedKey(alertScopeKey);
        setAlertLoadState("ready");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setAlertIncidents([]);
        setAlertError(
          reason instanceof Error
            ? reason.message
            : "Could not load regression incidents.",
        );
        setAlertLoadedKey(alertScopeKey);
        setAlertLoadState("error");
      });

    return () => controller.abort();
  }, [alertReloadToken, alertScopeKey, dataMode, hasActiveKey, routeReady, workspaceId]);

  useEffect(() => {
    const controller = new AbortController();
    if (!routeReady || dataMode === "example" || workspaceId === null) {
      return () => controller.abort();
    }
    queueMicrotask(() => {
      if (!controller.signal.aborted) setActionQueueLoadState("loading");
    });
    fetch(`/api/v1/action-queue?status=open&limit=20&workspace_id=${encodeURIComponent(workspaceId)}`, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          setActionQueue([]);
          setActionQueueLoadState("unauthorized");
          return;
        }
        if (!response.ok) throw new Error("Could not load the action queue.");
        const payload = (await response.json()) as { data?: ActionQueueItem[] };
        setActionQueue(Array.isArray(payload.data) ? payload.data : []);
        setActionQueueLoadState("ready");
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setActionQueue([]);
        setActionQueueError(reason instanceof Error ? reason.message : "Could not load the action queue.");
        setActionQueueLoadState("error");
      });
    return () => controller.abort();
  }, [alertReloadToken, dataMode, routeReady, workspaceId]);

  const setDataMode = (next: DataMode) => {
    if (sampleOnly) {
      setDataModeState("example");
      return;
    }
    setDataModeState(next);
    setTraceSessionId(null);
    setTraceCorrelationHandle(null);
    setTraceOrigin("evidence");
    setIncidentId(null);
    writeRouteState(view, range, next, null, null, "evidence");
  };
  const goTo = (next: View) => {
    setInternalView(next);
    onViewChange?.(next);
    setTraceSessionId(null);
    setTraceCorrelationHandle(null);
    setIncidentId(null);
    if (!sampleOnly) writeRouteState(next, range, dataMode);
  };
  const openTrace = (sessionId: string, correlationHandle?: string | null) => {
    const origin = view;
    setTraceSessionId(sessionId);
    setTraceCorrelationHandle(correlationHandle || null);
    setTraceOrigin(origin);
    setIncidentId(null);
    setInternalView("evidence");
    onViewChange?.("evidence");
    if (!sampleOnly) {
      writeRouteState(
        "evidence",
        range,
        dataMode,
        sessionId,
        correlationHandle || null,
        origin,
      );
    }
  };
  const closeTrace = () => {
    setTraceSessionId(null);
    setTraceCorrelationHandle(null);
    setIncidentId(null);
    setInternalView(traceOrigin);
    onViewChange?.(traceOrigin);
    if (!sampleOnly) writeRouteState(traceOrigin, range, dataMode);
  };
  const selectRange = (next: string) => {
    setRange(next);
    if (!sampleOnly && dataMode === "my") onRefresh(next);
    if (!sampleOnly) writeRouteState(view, next, dataMode);
  };
  const openIncidentEvidence = (nextIncidentId: string) => {
    setIncidentId(nextIncidentId);
    setTraceSessionId(null);
    setTraceCorrelationHandle(null);
    setTraceOrigin("issues");
    setInternalView("evidence");
    onViewChange?.("evidence");
    if (!sampleOnly) {
      writeRouteState(
        "evidence",
        range,
        dataMode,
        null,
        null,
        "issues",
        false,
        nextIncidentId,
      );
    }
  };
  const refreshAll = () => {
    setAlertReloadToken((value) => value + 1);
    if (!sampleOnly) onRefresh(range);
  };
  const retryError = workspace ? refreshAll : onCreateWorkspace;
  const retryErrorLabel = workspace ? "Retry dashboard data" : "Retry workspace setup";
  const copyKey = async () => {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      trackActivationEvent("api_key_copied", { copy_method: "clipboard" });
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      trackActivationEvent("api_key_copy_failed", { copy_method: "clipboard" });
      setCopied(false);
    }
  };

  const pageControls =
    view === "issues" ? null : (
      <PageControls
        range={range}
        onRangeChange={selectRange}
        onRefresh={refreshAll}
        showRefresh={!sampleOnly}
      />
    );

  if (!routeReady) {
    return (
      <main className="mx-auto min-h-screen max-w-6xl px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-strong">TrackMCP dashboard</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">Loading your selected dashboard view</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">We’re opening the view and data source you selected. Your live data and Example data stay separate.</p>
      </main>
    );
  }

  return (
    <div className={"dashboard-shell min-h-screen font-sans text-ink " + (preview ? "relative h-full min-h-0 overflow-hidden" : "relative")} data-dashboard-view={view}>
      {!preview && <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs leading-relaxed text-amber-900 lg:hidden" role="status">
        The TrackMCP dashboard is supported on desktop browsers for this pilot. For the full navigation and data tables, open TrackMCP on a desktop-sized browser window.
      </div>}
      <aside className={(preview ? "absolute " : "fixed ") + "bottom-0 left-0 top-[52px] z-30 hidden border-r border-line bg-white lg:flex lg:flex-col " + (sidebarCollapsed ? "w-[68px]" : "w-[248px]")}>
        <DashboardNav
          view={view}
          items={primaryNav}
          onNavigate={goTo}
          label="Primary navigation"
          groupLabel="Understand"
          collapsed={sidebarCollapsed}
        />
        <DashboardNav
          view={view}
          items={outcomeNav}
          onNavigate={goTo}
          label="Outcome navigation"
          groupLabel="Outcome"
          collapsed={sidebarCollapsed}
        />
        <DashboardNav
          view={view}
          items={investigationNav}
          onNavigate={goTo}
          label="Investigation navigation"
          groupLabel="Investigate"
          collapsed={sidebarCollapsed}
        />
        <DashboardNav
          view={view}
          items={configureNav}
          onNavigate={goTo}
          label="Configuration navigation"
          groupLabel="Configure"
          collapsed={sidebarCollapsed}
        />
        {!sampleOnly && <div className={"mt-auto border-t border-line " + (sidebarCollapsed ? "p-2" : "p-3")}>
          <button
            type="button"
            onClick={onSignOut}
            aria-label={sidebarCollapsed ? "Sign out" : undefined}
            title={sidebarCollapsed ? "Sign out" : undefined}
            className={"flex w-full cursor-pointer items-center rounded-lg py-2.5 text-[13px] text-muted hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (sidebarCollapsed ? "justify-center" : "gap-3 px-3")}
          >
            <LogOut size={16} />
            {!sidebarCollapsed && "Sign out"}
          </button>
          <div className={"mt-3 flex items-center border-t border-line pt-3 " + (sidebarCollapsed ? "justify-center" : "gap-2 px-2")}>
            <span title={sidebarCollapsed ? displayName : undefined} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-soft text-[10px] font-bold text-brand-strong">
              {displayName.slice(0, 1).toUpperCase()}
            </span>
            {!sidebarCollapsed && <span className="min-w-0 truncate text-[11.5px] text-muted">
              {displayName}
            </span>}
          </div>
        </div>}
      </aside>
      <div className={
        (preview ? "h-full overflow-x-hidden overflow-y-auto pt-[96px] " : "pt-[96px] ") +
        (sidebarCollapsed ? "lg:pl-[68px]" : "lg:pl-[248px]") +
        " lg:pt-[52px]"
      }>
        <header data-site-nav className={preview ? "absolute left-0 right-0 top-0 z-40 flex min-h-[52px] flex-wrap items-center justify-between gap-2 bg-white/95 px-4 py-2 backdrop-blur sm:px-8 lg:h-[52px] lg:flex-nowrap lg:py-0" : "fixed left-0 right-0 top-0 z-40 flex min-h-[52px] flex-wrap items-center justify-between gap-2 bg-white/95 px-4 py-2 backdrop-blur sm:px-8 lg:h-[52px] lg:flex-nowrap lg:py-0"}>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <TrackMCPLogo asLink={false} mark size="footer" variant="green" />
            {!preview && <button
              type="button"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-8 w-8 cursor-pointer place-items-center rounded-md text-muted hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:grid"
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
            </button>}
            {workspaces.length > 1 && (
              <label className="flex min-w-0 items-center gap-2 text-[11px] text-muted">
                <span className="sr-only">Workspace</span>
                <select
                  aria-label="Workspace"
                  value={workspace?.id || ""}
                  onChange={(event) => onSelectWorkspace(event.target.value)}
                  className="w-[35vw] max-w-[180px] min-w-0 rounded-md border border-line bg-white px-2 py-1.5 text-xs font-medium text-ink outline-none focus:ring-2 focus:ring-brand"
                >
                  {workspaces.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {sampleOnly && !preview && <DemoIntegrationCta label="Integrate your MCP">
              Integrate your MCP
            </DemoIntegrationCta>}
            {!sampleOnly && <DataModeToggle dataMode={dataMode} onChange={setDataMode} />}
            {!preview && !sampleOnly && <LanguageSwitcher />}
          </div>
        </header>
        {!preview && <div className="border-b border-line bg-white px-4 py-2.5 lg:hidden">
          <div className="flex gap-1 overflow-x-auto" role="navigation" aria-label="Dashboard navigation">
            {(sampleOnly ? demoNav : allNav).map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={view === item.id ? "page" : undefined}
                onClick={() => goTo(item.id)}
                className={
                  "shrink-0 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
                  (view === item.id
                    ? "bg-brand-strong text-white"
                    : "text-muted hover:bg-paper hover:text-ink")
                }
              >
                <NavItemLabel item={item} />
              </button>
            ))}
          </div>
        </div>}
        <main
          className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8 sm:py-8"
          style={preview ? { zoom: 0.875 } : undefined}
        >
          {error && !isExample && (
            <ErrorBanner message={error} onRetry={retryError} retryLabel={retryErrorLabel} />
          )}
          {newKey && (
            <ConnectionKeyDialog apiKey={newKey} copied={copied} onCopy={() => void copyKey()} onDismiss={onDismissKey} />
          )}
          {view === "setup" ? (
            <SetupView
              keys={keys}
              workspaceId={workspace?.id || null}
              analytics={analytics}
              error={isExample ? "" : error}
              working={working}
              onCreateWorkspace={onCreateWorkspace}
              onGenerateKey={onGenerateKey}
              onRevokeKey={onRevokeKey}
              onRotateKey={onRotateKey}
              onRefresh={() => onRefresh(range)}
              onOpenOverview={() => goTo("overview")}
              readOnly={sampleOnly}
            />
          ) : !isExample && (!workspace || !hasActiveKey || zeroEventState) ? (
            <ServerConnectionState
              view={view}
              state={!workspace ? "workspace" : !hasActiveKey ? "key" : "events"}
              working={working}
              checking={activityCheck.status === "checking"}
              checkResult={activityCheck}
              onPrimary={
                !workspace
                  ? () => {
                    goTo("setup");
                    onCreateWorkspace();
                  }
                  : !hasActiveKey
                    ? () => goTo("setup")
                    : () => void runActivityCheck()
              }
              onUseExample={() => setDataMode("example")}
              pageControls={pageControls}
            />
          ) : traceSessionId || traceCorrelationHandle ? (
            <TraceExplorer
              key={
                (traceSessionId || "") + ":" + (traceCorrelationHandle || "")
              }
              sessionId={traceSessionId}
              correlationHandle={traceCorrelationHandle}
              workspaceId={workspaceId}
              sampleMode={dataMode === "example"}
              originLabel={viewLabels[traceOrigin]}
              onBack={closeTrace}
            />
          ) : !displayedAnalytics ? (
            dataLoading && !error ? (
              <DataLoadingState view={view} />
            ) : (
              <LiveDataState
                message={
                  error
                    ? "Live data could not be loaded"
                    : "No live data available for this period."
                }
                onRetry={refreshAll}
                permission={/authoriz|permission/i.test(error)}
                onUseExample={() => setDataMode("example")}
              />
            )
          ) : (
            <>
              {pendingServer && (
                <PendingServerPanel
                  server={pendingServer}
                  checking={activityCheck.status === "checking" && activityCheck.server === pendingServer}
                  result={activityCheck.server === pendingServer ? activityCheck : null}
                  onCheck={(name) => void runActivityCheck(name)}
                />
              )}
              <ViewContent
              view={view}
              analytics={displayedAnalytics}
              toolQuality={displayedQuality}
              dataMode={dataMode}
              onViewChange={goTo}
              onViewTrace={openTrace}
              onViewIncidentEvidence={openIncidentEvidence}
              incident={
                incidentId
                  ? visibleAlertIncidents.find((item) => item.id === incidentId) ||
                    null
                  : null
              }
              alertIncidents={visibleAlertIncidents}
              alertLoadState={visibleAlertLoadState}
              alertError={alertError}
              actionQueue={isExample ? [] : actionQueue}
              actionQueueLoadState={isExample ? "ready" : actionQueueLoadState}
              actionQueueError={actionQueueError}
              actionQueueMutation={actionQueueMutation}
              onActionQueueMutation={async (id, action) => {
                setActionQueueMutation(id);
                try {
                  const body = action === "snooze"
                    ? { action, until: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() }
                    : { action };
                  const response = await fetch(`/api/v1/action-queue/${encodeURIComponent(id)}?workspace_id=${encodeURIComponent(workspaceId || "")}`, {
                    method: "PATCH",
                    credentials: "same-origin",
                    headers: { "Content-Type": "application/json", Accept: "application/json" },
                    body: JSON.stringify(body),
                  });
                  if (!response.ok) throw new Error(response.status === 409 ? "This signal changed. Refresh and try again." : "Could not update this signal.");
                  setAlertReloadToken((value) => value + 1);
                } catch (reason) {
                  setActionQueueError(reason instanceof Error ? reason.message : "Could not update this signal.");
                } finally {
                  setActionQueueMutation(null);
                }
              }}
              onRefresh={refreshAll}
              pageControls={pageControls}
              hasMyData={Boolean(analytics && analytics.total_events > 0)}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function NavItemLabel({ item }: { item: NavItem }) {
  return <span className="truncate">{item.label}</span>;
}

const navAccentClasses: Record<NavAccent, { icon: string; marker: string }> = {
  blue: { icon: "text-brand-strong", marker: "bg-brand-soft" },
  teal: { icon: "text-teal-700", marker: "bg-teal-50" },
  violet: { icon: "text-violet-700", marker: "bg-violet-50" },
  amber: { icon: "text-amber-700", marker: "bg-amber-50" },
  coral: { icon: "text-orange-700", marker: "bg-orange-50" },
  slate: { icon: "text-slate-600", marker: "bg-slate-100" },
  green: { icon: "text-green-700", marker: "bg-green-50" },
};

function DashboardNav({
  view,
  items,
  onNavigate,
  label,
  groupLabel,
  collapsed = false,
}: {
  view: View;
  items: NavItem[];
  onNavigate: (view: View) => void;
  label: string;
  groupLabel: string;
  collapsed?: boolean;
}) {
  return (
    <nav aria-label={label} className={groupLabel ? "mt-3 " + (collapsed ? "px-2" : "px-3") : "mt-4 " + (collapsed ? "px-2" : "px-3")}>
      {groupLabel && !collapsed && (
        <p className="mb-1 px-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
          {groupLabel}
        </p>
      )}
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          aria-current={view === item.id ? "page" : undefined}
          aria-label={collapsed ? item.label : undefined}
          title={collapsed ? item.label : undefined}
          onClick={() => onNavigate(item.id)}
          className={
            "mb-0.5 flex w-full cursor-pointer items-center rounded-lg py-1.5 text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
            (collapsed ? "justify-center px-1.5" : "gap-2.5 px-2.5 text-left") + " " +
            (view === item.id
              ? "bg-brand-strong text-white shadow-[0_8px_20px_-14px_rgba(22,163,74,0.28)]"
              : "text-muted hover:bg-paper hover:text-ink")
          }
        >
          <span className={
            "grid h-6 w-6 shrink-0 place-items-center rounded-md " +
            (view === item.id ? "bg-white/15 text-white" : navAccentClasses[item.accent].marker + " " + navAccentClasses[item.accent].icon)
          }>
            <item.icon size={15} strokeWidth={view === item.id ? 2.2 : 1.8} />
          </span>
          {!collapsed && <NavItemLabel item={item} />}
        </button>
      ))}
    </nav>
  );
}

function DataModeToggle({
  dataMode,
  onChange,
}: {
  dataMode: DataMode;
  onChange: (dataMode: DataMode) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span className="hidden text-[11px] font-semibold text-faint sm:inline">Data</span>
      <div className="flex items-center gap-1.5" role="group" aria-label="Data source">
        {/* Both labels keep the same width, so switching mode cannot resize the
            control or move it. */}
        <div className="inline-flex rounded-lg border border-line bg-white p-0.5">
          <button
            type="button"
            aria-pressed={dataMode === "my"}
            aria-label="Show live workspace data"
            title="Your workspace — show my server data"
            onClick={() => onChange("my")}
            className={
              "w-[72px] cursor-pointer rounded-md py-2 text-center text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
              (dataMode === "my"
                ? "bg-brand-strong text-white"
                : "text-muted hover:bg-paper hover:text-ink")
            }
          >
            Live
          </button>
          <button
            type="button"
            aria-pressed={dataMode === "example"}
            aria-label="Explore guided example data"
            title="Guided example only — not live workspace data"
            onClick={() => onChange("example")}
            className={
              "w-[72px] cursor-pointer rounded-md py-2 text-center text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
              (dataMode === "example"
                ? "bg-brand text-white"
                : "text-brand-strong hover:bg-brand-soft")
            }
          >
            Explore
          </button>
        </div>
        {/* The caption sits in a fixed slot so its length never shifts the control. */}
        <span
          className={"hidden w-[250px] shrink-0 text-[10px] font-normal sm:inline-block " + (dataMode === "example" ? "text-brand-strong" : "text-faint")}
          aria-live="polite"
        >
          {dataMode === "my" ? "Viewing your live workspace data" : "Viewing guided example data, not your workspace"}
        </span>
      </div>
    </div>
  );
}

function DateRange({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [customError, setCustomError] = useState("");
  const options = [
    { value: "7", label: "Last 7 days" },
    { value: "30", label: "Last 30 days" },
    { value: "90", label: "Last 90 days" },
  ];
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label || (value.startsWith("custom:") ? "Custom range" : "Selected range");

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Activity date range">
      <span className="sr-only">Activity date range</span>
      <div className="inline-flex rounded-lg border border-line bg-white p-0.5">
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={
              "cursor-pointer rounded-md px-2.5 py-2 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
              (value === option.value
                ? "bg-brand-strong text-white shadow-[0_6px_16px_-12px_rgba(22,163,74,0.28)]"
                : "text-muted hover:bg-paper hover:text-ink")
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      <details className="relative hidden sm:block">
        <summary className="flex h-9 cursor-pointer list-none items-center gap-1 rounded-md border border-line px-2.5 text-[11px] font-semibold text-muted hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <CalendarDays size={13} /> Custom
        </summary>
        <div className="absolute right-0 z-20 mt-2 grid min-w-[230px] gap-2 rounded-lg border border-line bg-white p-3 shadow-lg">
          <label className="grid gap-1 text-[11px] font-semibold text-muted">From<input data-range-from type="date" onChange={() => setCustomError("")} className="h-8 rounded border border-line px-2 text-xs font-normal text-ink" /></label>
          <label className="grid gap-1 text-[11px] font-semibold text-muted">To<input data-range-to type="date" onChange={() => setCustomError("")} className="h-8 rounded border border-line px-2 text-xs font-normal text-ink" /></label>
          <button type="button" className="cursor-pointer rounded-md bg-ink px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" onClick={(event) => {
            const root = (event.currentTarget as HTMLButtonElement).parentElement;
            const from = root?.querySelector<HTMLInputElement>("[data-range-from]")?.value || "";
            const to = root?.querySelector<HTMLInputElement>("[data-range-to]")?.value || "";
            if (!from || !to) {
              setCustomError("Choose both a start and end date.");
              return;
            }
            const start = Date.parse(`${from}T00:00:00Z`);
            const end = Date.parse(`${to}T00:00:00Z`);
            const maxWindowMs = 90 * 24 * 60 * 60 * 1000;
            if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
              setCustomError("The end date must be on or after the start date.");
              return;
            }
            if (end - start > maxWindowMs) {
              setCustomError("Choose a range of 90 days or less.");
              return;
            }
            setCustomError("");
            onChange(`custom:${from}:${to}`);
          }}>Apply range</button>
          {customError && <p role="alert" className="text-[10px] leading-relaxed text-red-700">{customError}</p>}
          <p className="text-[10px] leading-relaxed text-faint">Choose a bounded range of up to 90 days. Data is still privacy-safe and scan-capped.</p>
        </div>
      </details>
      <span data-range-summary className="text-[11px] font-medium text-faint" aria-live="polite">{"Showing " + selectedLabel.toLowerCase()}</span>
    </div>
  );
}

function PageControls({
  range,
  onRangeChange,
  onRefresh,
  showRefresh = true,
}: {
  range: string;
  onRangeChange: (range: string) => void;
  onRefresh: () => void;
  showRefresh?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DateRange value={range} onChange={onRangeChange} />
      {showRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh dashboard data"
          title="Refresh data"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-md border border-line text-muted hover:bg-paper hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <RefreshCw size={15} />
        </button>
      )}
    </div>
  );
}

function ErrorBanner({
  message,
  onRetry,
  retryLabel = "Retry",
}: {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      role="alert"
    >
      <AlertTriangle size={16} />
      <span className="min-w-0 flex-1">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        aria-label={retryLabel}
        className="cursor-pointer font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
      >
        {retryLabel}
      </button>
    </div>
  );
}

const emptyPageCopy: Record<
  View,
  {
    description: string;
    preview: Array<{ label: string; detail: string }>;
  }
> = {
  overview: {
    description:
      "See activity, explicit work outcomes, and what deserves attention next.",
    preview: [
      { label: "Assistants using your MCP", detail: "Which assistants are showing up in observed sessions." },
      { label: "Observed work", detail: "Bounded activity, sessions, errors, and trends." },
      { label: "Explicit successes", detail: "Work your application reported as completed." },
      { label: "Signals to investigate", detail: "Evidence-backed issues worth reviewing next." },
    ],
  },
  journeys: {
    description:
      "Understand what work is being attempted and where it stops.",
    preview: [
      { label: "Work attempted", detail: "The business tasks users start, such as invoice lookup." },
      { label: "Completed", detail: "Tasks with an explicit successful outcome." },
      { label: "Explicitly failed", detail: "Tasks your server reported as failed or ended with an error." },
      { label: "Unknown / unresolved", detail: "Work without an explicit outcome; it is not counted as success or failure." },
      { label: "Sessions", detail: "The client, steps, timing, and trace behind each task." },
    ],
  },
  capabilities: {
    description:
      "See what the server offers and which capabilities are observed in use.",
    preview: [
      { label: "Features observed", detail: "What your MCP offers versus what people use." },
      { label: "Feature uses observed", detail: "How much activity each feature receives." },
      { label: "Reliability", detail: "Returned errors and retries by feature." },
      { label: "Evidence", detail: "A trace to inspect when a capability needs context." },
    ],
  },
  resources: {
    description: "See bounded resource and prompt method observations without exposing content or inputs.",
    preview: [
      { label: "Resource activity", detail: "Information lookups and privacy-safe item counts." },
      { label: "Guided-help activity", detail: "Prompts observed at the server boundary." },
      { label: "Read outcomes", detail: "Completed, failed, and needs-input states." },
      { label: "Privacy boundary", detail: "No resource content, URI, or prompt argument is shown." },
    ],
  },
  quality: {
    description:
      "Review observed capability quality without turning insufficient data into a failure.",
    preview: [
      { label: "Explicit success", detail: "Work your server reported as completed." },
      { label: "Errors and retries", detail: "Reliability friction for each feature." },
      { label: "Response timing", detail: "Observed response timing over the selected period." },
      { label: "Insufficient data", detail: "A clear reason when a metric is not trustworthy yet." },
    ],
  },
  issues: {
    description:
      "Review what deserves attention next, ordered by evidence strength and affected volume.",
    preview: [
      { label: "Issue", detail: "A regression or signal identified from observed data." },
      { label: "Severity", detail: "The current state, such as firing, resolved, or suppressed." },
      { label: "Affected volume", detail: "How much observed activity supports the signal." },
      { label: "Evidence", detail: "The baseline, comparison, threshold, and recovery context." },
    ],
  },
  clients: {
    description: "See which assistants and privacy-safe account groups are showing up.",
    preview: [
      { label: "Assistants", detail: "Applications reported by connected sessions." },
      { label: "Account groups", detail: "Privacy-safe grouping when your team enables it." },
      { label: "Activity", detail: "Feature uses and sessions by assistant." },
      { label: "Evidence", detail: "A trace for the activity you want to understand." },
    ],
  },
  evidence: {
    description: "Open technical evidence when a business signal needs detail.",
    preview: [
      { label: "Sessions", detail: "A selected task or interaction to investigate." },
      { label: "Timeline", detail: "The ordered steps, timing, and status of the trace." },
      { label: "Related events", detail: "The link that connects related server events." },
      { label: "Bounded events", detail: "Redacted event detail without unbounded payloads." },
    ],
  },
  setup: {
    description: "Connect a server and manage the key for this workspace.",
    preview: [
      { label: "Connection key", detail: "The secure credential your server uses to send activity." },
      { label: "SDK setup", detail: "Install the SDK for your server language." },
      { label: "First event", detail: "Send one real tool call to confirm the connection." },
      { label: "Data flow", detail: "See what is redacted, bounded, and never requested." },
    ],
  },
};

function ConnectionKeyDialog({
  apiKey,
  copied,
  onCopy,
  onDismiss,
}: {
  apiKey: string;
  copied: boolean;
  onCopy: () => void;
  onDismiss: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [snippetCopied, setSnippetCopied] = useState(false);
  const dismissRef = useRef<HTMLButtonElement | null>(null);

  // The key is only ever visible in this dialog, so this is the one place a
  // ready-to-paste snippet can carry it. Ten of twelve keys never sent an
  // event; the gap is between copying a key and getting it into the server.
  const setupSnippet = `import { withTrackMCP } from "@trackmcp/sdk";

export default withTrackMCP(server, {
  apiKey: "${apiKey}",
  service: "my-mcp-server",
  environment: "production",
});`;

  const copySnippet = () => {
    const write = navigator.clipboard?.writeText(setupSnippet);
    if (!write) {
      setSnippetCopied(false);
      trackActivationEvent("api_key_copy_failed", { copy_method: "snippet_with_key" });
      return;
    }
    void write.then(
      () => {
        setSnippetCopied(true);
        trackActivationEvent("api_key_copied", { copy_method: "snippet_with_key" });
      },
      () => {
        setSnippetCopied(false);
        trackActivationEvent("api_key_copy_failed", { copy_method: "snippet_with_key" });
      },
    );
  };

  // A brand-new key cannot be recovered. Warn before the browser drops it on a
  // reload, close or back navigation while it is still on screen.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
      return "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    dismissRef.current?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="connection-key-title"
        aria-describedby="connection-key-description"
        className="w-full max-w-2xl rounded-2xl border border-line bg-white p-6 shadow-[0_40px_120px_-40px_rgba(10,10,10,0.45)] sm:p-7"
      >
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <KeyRound size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="connection-key-title" className="text-xl font-semibold tracking-[-0.02em] text-ink">
              Save this connection key now
            </h2>
            <p id="connection-key-description" className="mt-2 text-sm leading-relaxed text-muted">
              This is the only time the full key is shown. Put it in your server as <code className="rounded bg-paper px-1 py-0.5 font-mono text-[12px] text-ink">TRACKMCP_KEY</code> before you close this window. If you lose it, create a new key and revoke this one.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-paper p-3">
          <code className="min-w-0 flex-1 break-all font-mono text-xs text-ink">{apiKey}</code>
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {copied ? <Check size={13} className="text-brand-strong" aria-hidden="true" /> : <Clipboard size={13} aria-hidden="true" />}
            {copied ? "Copied" : "Copy key"}
          </button>
        </div>
        <div className="mt-4 rounded-lg border border-line bg-paper p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">Paste this into your server</p>
            <button
              type="button"
              onClick={copySnippet}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-2.5 py-1.5 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {snippetCopied ? <Check size={13} className="text-brand-strong" aria-hidden="true" /> : <Clipboard size={13} aria-hidden="true" />}
              {snippetCopied ? "Copied" : "Copy snippet"}
            </button>
          </div>
          <pre className="mt-2 overflow-x-auto rounded bg-white p-2 font-mono text-[11px] leading-relaxed text-ink">{setupSnippet}</pre>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Restart the server, then make one real tool call. Setup changes to &ldquo;First server activity verified&rdquo; on its own, so there is nothing else to click.
          </p>
        </div>
        <label className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-body">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className="mt-0.5 h-4 w-4 cursor-pointer accent-[color:var(--brand-strong,#16a34a)]"
          />
          <span>I have saved this key somewhere I can reach it later.</span>
        </label>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            ref={dismissRef}
            type="button"
            disabled={!acknowledged}
            onClick={onDismiss}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Done
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ServerConnectionState({
  view,
  state,
  working,
  checking,
  checkResult,
  onPrimary,
  onUseExample,
  pageControls,
}: {
  view: View;
  state: "workspace" | "key" | "events";
  working: boolean;
  checking: boolean;
  checkResult: { status: "idle" | "checking" | "found" | "none" | "error"; count: number | null; at: string | null; message?: string };
  onPrimary: () => void;
  onUseExample: () => void;
  pageControls: ReactNode;
}) {
  const copy = emptyPageCopy[view];
  const title = viewLabels[view];
  const primaryLabel =
    state === "workspace"
      ? "Complete setup"
      : state === "key"
        ? "Complete setup"
        : "Check for server activity";
  const message =
    state === "events"
      ? "Your MCP server has not sent its first event yet."
      : "Your MCP server is not connected yet.";
  const detail =
    state === "workspace"
      ? "Connect one server to start filling the dashboard."
      : state === "key"
        ? "Create a key, add it to the server, and send one event."
        : "A key exists, but no event arrived in this period.";
  const steps = state === "workspace"
    ? ["Create a workspace", "Create a connection key", "Send your first MCP event"]
    : state === "key"
      ? ["Create a connection key", "Add TRACKMCP_KEY to your server", "Make one real tool call"]
      : ["Restart the server", "Make one real tool call", "Refresh this view"];

  return (
    <div>
      <PageIntro title={title} description={copy.description} actions={pageControls} />
      <section className="overflow-hidden rounded-2xl border border-line bg-white p-6 shadow-[0_24px_60px_-44px_rgba(22,163,74,0.16)] sm:p-8">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Info size={19} />
          </span>
          <div className="min-w-0">
            <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-ink">
              {message}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              {detail}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={working || checking}
                aria-busy={checking}
                onClick={onPrimary}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {working || checking ? "Checking…" : primaryLabel}
                {checking ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={15} />}
              </button>
              <button
                type="button"
                onClick={onUseExample}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                See Example data
              </button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className={
                "mt-4 rounded-lg border px-3 py-2 text-xs leading-relaxed " +
                (checkResult.status === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : checkResult.status === "found"
                    ? "border-brand/30 bg-brand-soft/40 text-brand-strong"
                    : checkResult.status === "none"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-line bg-paper text-muted")
              }
            >
              {checkResult.status === "checking"
                ? "Checking the ingest endpoint for activity in the selected range…"
                : checkResult.status === "found"
                  ? `Checked at ${checkResult.at}: found ${checkResult.count} event${checkResult.count === 1 ? "" : "s"} in the selected range.`
                  : checkResult.status === "none"
                    ? `Checked at ${checkResult.at}: no events in the selected range. The key is valid, so the server is either not running the SDK or cannot reach the ingest URL.`
                    : checkResult.status === "error"
                      ? `The check failed at ${checkResult.at}: ${checkResult.message || "the request did not complete."}`
                      : "This button re-reads the ingest data now. It never sends fake telemetry."}
            </p>
            <ol className="mt-6 grid gap-2 border-t border-line pt-5 text-xs sm:grid-cols-3" aria-label="Next steps">
              {steps.map((step, index) => (
                <li key={step} className="flex items-start gap-2 rounded-xl bg-brand-soft/20 px-3 py-3 text-muted">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[10px] font-bold text-brand-strong">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

function PendingServerPanel({
  server,
  checking,
  result,
  onCheck,
}: {
  server: string;
  checking: boolean;
  result: { status: "idle" | "checking" | "found" | "none" | "error"; count: number | null; at: string | null; message?: string; server?: string | null } | null;
  onCheck: (server: string) => void;
}) {
  const status = result?.status ?? "idle";
  const at = result?.at ?? "";
  const outcome =
    status === "found"
      ? `Checked at ${at}: events from ${server} are arriving.`
      : status === "none"
        ? `Checked at ${at}: no events from ${server} in the selected range. The key is valid, so the server is either not running the SDK or cannot reach the ingest URL.`
        : status === "error"
          ? `The check failed at ${at}: ${result?.message || "unknown error"}.`
          : "";
  return (
    <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-5" role="status">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">Waiting for a first event</p>
      <h2 className="mt-2 text-lg font-semibold text-ink">No events yet from {server}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
        A connection key is scoped to this server, but nothing has reached TrackMCP from it yet. Put
        {" "}<code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-ink">TRACKMCP_KEY</code>{" "}
        in that server, make one real tool call, then check again. Activity from your other servers is shown below as usual.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onCheck(server)}
          disabled={checking}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {checking ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={13} aria-hidden="true" />}
          {checking ? "Checking…" : "Check for server activity"}
        </button>
        {outcome && <p className={"text-xs leading-relaxed " + (status === "error" ? "text-red-700" : "text-amber-900")} role={status === "error" ? "alert" : "status"}>{outcome}</p>}
      </div>
    </section>
  );
}

function DataLoadingState({ view }: { view: View }) {
  return (
    <section
      className="grid min-h-[420px] place-items-center rounded-2xl border border-line bg-white p-8 text-center shadow-[0_24px_60px_-44px_rgba(22,163,74,0.14)]"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="max-w-lg">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
          <Loader2 size={22} className="animate-spin" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">Loading {viewLabels[view]}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Fetching your live workspace data. This usually takes a few seconds.
        </p>
      </div>
    </section>
  );
}

function LiveDataState({
  message,
  onRetry,
  permission,
  onUseExample,
  description,
}: {
  message: string;
  onRetry: () => void;
  permission: boolean;
  onUseExample?: () => void;
  description?: string;
}) {
  return (
    <section className="grid min-h-[420px] place-items-center rounded-2xl border border-line bg-white p-8 text-center shadow-[0_24px_60px_-44px_rgba(22,163,74,0.14)]">
      <div className="max-w-lg">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
          <AlertTriangle size={22} />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">
          {permission ? "You cannot view this workspace" : message}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {description || (permission
            ? "Request access or return to your workspace. No other data source was substituted."
            : "Your data could not be shown for this request. Try again or narrow the selected period.")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <RefreshCw size={15} />
            Retry
          </button>
          {onUseExample && (
            <button
              type="button"
              onClick={onUseExample}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              See Example data
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function ViewContent({
  view,
  analytics,
  toolQuality,
  dataMode,
  incident,
  alertIncidents,
  alertLoadState,
  alertError,
  actionQueue,
  actionQueueLoadState,
  actionQueueError,
  actionQueueMutation,
  onActionQueueMutation,
  onViewChange,
  onViewTrace,
  onViewIncidentEvidence,
  onRefresh,
  pageControls,
  hasMyData,
}: {
  view: View;
  analytics: Analytics;
  toolQuality: ToolQualityResponse | null;
  dataMode: DataMode;
  incident: AlertIncident | null;
  alertIncidents: AlertIncident[];
  alertLoadState: AlertLoadState;
  alertError: string;
  actionQueue: ActionQueueItem[];
  actionQueueLoadState: ActionQueueLoadState;
  actionQueueError: string;
  actionQueueMutation: string | null;
  onActionQueueMutation: (id: string, action: "acknowledge" | "snooze" | "resolve") => Promise<void>;
  onViewChange: (view: View) => void;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
  onViewIncidentEvidence: (incidentId: string) => void;
  onRefresh: () => void;
  pageControls: ReactNode;
  hasMyData: boolean;
}) {
  if (view === "journeys")
    return (
      <JourneysView
        analytics={analytics}
        dataMode={dataMode}
        hasMyData={hasMyData}
        pageControls={pageControls}
        onViewChange={onViewChange}
        onViewTrace={onViewTrace}
      />
    );
  if (view === "capabilities")
    return (
      <CapabilitiesView
        analytics={analytics}
        dataMode={dataMode}
        hasMyData={hasMyData}
        pageControls={pageControls}
        onViewTrace={onViewTrace}
      />
    );
  if (view === "resources")
    return (
      <ResourcesPromptsView
        analytics={analytics}
        dataMode={dataMode}
        hasMyData={hasMyData}
        pageControls={pageControls}
      />
    );
  if (view === "quality")
    return (
      <QualityView
        analytics={analytics}
        data={toolQuality}
        dataMode={dataMode}
        hasMyData={hasMyData}
        pageControls={pageControls}
        onViewTrace={onViewTrace}
        onRefresh={onRefresh}
      />
    );
  if (view === "issues")
    return (
      <IssuesView
        analytics={analytics}
        toolQuality={toolQuality}
        dataMode={dataMode}
        hasMyData={hasMyData}
        incidents={alertIncidents}
        alertLoadState={alertLoadState}
        alertError={alertError}
        actionQueue={actionQueue}
        actionQueueLoadState={actionQueueLoadState}
        actionQueueError={actionQueueError}
        actionQueueMutation={actionQueueMutation}
        onActionQueueMutation={onActionQueueMutation}
        onViewChange={onViewChange}
        onViewIncidentEvidence={onViewIncidentEvidence}
        onRefresh={onRefresh}
      />
    );
  if (view === "clients") return <ClientsView analytics={analytics} dataMode={dataMode} hasMyData={hasMyData} pageControls={pageControls} />;
  if (view === "evidence")
    return (
      <EvidenceView
        analytics={analytics}
        dataMode={dataMode}
        hasMyData={hasMyData}
        pageControls={pageControls}
        incident={incident}
        onViewTrace={onViewTrace}
        onViewChange={onViewChange}
      />
    );
  return (
    <Overview
      analytics={analytics}
      dataMode={dataMode}
      hasMyData={hasMyData}
      pageControls={pageControls}
      onViewChange={onViewChange}
      onViewTrace={onViewTrace}
    />
  );
}

function PageIntro({
  title,
  description,
  question,
  actions,
}: {
  title: string;
  description: string;
  question?: string;
  actions?: ReactNode;
}) {
  void question;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="dashboard-page-title tracking-[-0.035em] text-ink">
          {title}
        </h2>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">
          {description}
        </p>
      </div>
      {actions && <div className="shrink-0 pt-1">{actions}</div>}
    </div>
  );
}

function BusinessContext({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: string;
}) {
  // Secondary guidance is intentionally not rendered in the primary dashboard.
  // Definitions belong in the nearby InfoHint; workflows belong in Setup/docs.
  void title;
  void body;
  void action;
  return null;
}
function ExampleEvidencePreview({
  onViewTrace,
}: {
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
}) {
  return (
    <Panel
      title="Example session timeline"
      subtitle={`${EXAMPLE_SERVER.name} · Claude · invoice lookup · illustrative only`}
      action={{
        label: "View sample trace",
        onClick: () => onViewTrace("example-session-1", "example-correlation-1"),
      }}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
            <tr>
              <th className="pb-3">Time</th>
              <th className="pb-3">Step</th>
              <th className="pb-3">What happened</th>
              <th className="pb-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {EXAMPLE_EVIDENCE_STEPS.map((step) => (
              <tr key={step.time + step.action}>
                <td className="py-3 font-mono text-xs text-muted">{step.time}</td>
                <td className="py-3 font-medium text-ink">{step.action}</td>
                <td className="py-3 text-muted">{step.detail}</td>
                <td className="py-3 text-xs font-semibold text-brand-strong">{step.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function DataSourceStrip({
  dataMode,
  hasMyData,
  view,
}: {
  dataMode: DataMode;
  hasMyData: boolean;
  view: View;
}) {
  void dataMode;
  void hasMyData;
  void view;
  return null;
}
function Panel({
  title,
  subtitle,
  children,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: { label: string; onClick?: () => void; href?: string };
  className?: string;
}) {
  return (
    <section className={`rounded-lg border border-line bg-white p-5 shadow-none sm:p-6 ${className ?? ""}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="dashboard-section-title text-ink">{title}</h2>
          {subtitle && <InfoHint label={`About ${title}`} text={subtitle} />}
        </div>
        {action?.href ? (
          <a
            href={action.href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {action.label}
            <ExternalLink size={13} />
          </a>
        ) : action ? (
          <button
            type="button"
            onClick={action.onClick}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {action.label}
            <ChevronRight size={13} />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function InfoHint({ label, text }: { label: string; text: string }) {
  const tooltipId = useId();
  return (
    <span className="group relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={label}
        aria-describedby={tooltipId}
        title={text}
        className="grid h-5 w-5 cursor-pointer place-items-center rounded-full border border-line-strong bg-paper text-[11px] font-bold text-muted transition-colors hover:border-brand hover:text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        i
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute left-0 top-7 z-20 w-64 max-w-[min(16rem,calc(100vw-2rem))] rounded-md border border-line-strong bg-ink px-3 py-2 text-left text-[11px] font-normal leading-relaxed text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}
function Kpi({
  label,
  value,
  helper,
  icon: Icon,
}: {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-none">
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <span className="dashboard-label text-faint">{label}</span>
          <InfoHint label={`About ${label}`} text={helper} />
        </span>
        <span data-dashboard-kpi-icon className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-strong" aria-hidden="true">
          <Icon size={16} />
        </span>
      </div>
      <p className="dashboard-metric mt-3 tabular-nums tracking-[-0.04em] text-ink">
        {value}
      </p>
    </div>
  );
}
function ActionButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Icon size={14} />
      {label}
    </button>
  );
}
function StateNote({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="border border-line bg-white p-4">
      <p className="text-xs font-semibold text-ink">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
      {action}
    </div>
  );
}

function OverviewTakeaway({
  analytics,
  dataMode,
  hasMyData,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
}) {
  const totals = explicitOutcomeTotals(analytics);
  const isExample = dataMode === "example";

  let body = "Connect a server and send one real event to see what is happening.";
  if (isExample) {
    body = "This is illustrative data so your team can learn the dashboard before connecting a server.";
  } else if (!hasMyData || analytics.total_events === 0) {
    body = "No server activity has been observed in this period. A technical teammate can connect one server, then refresh this view after the first real event arrives.";
  } else {
    const activity = `${fmt(analytics.tool_calls)} observed ${analytics.tool_calls === 1 ? "action" : "actions"}`;
    const outcomes = totals.started
      ? `${fmt(totals.completed)} of ${fmt(totals.started)} explicit outcomes completed`
      : "no explicit completion outcome yet";
    const attention = analytics.insights.length
      ? `${fmt(analytics.insights.length)} signal${analytics.insights.length === 1 ? "" : "s"} need review`
      : "no evidence-backed signal needs review yet";
    body = `${activity}; ${outcomes}; ${attention}.`;
  }

  return (
    <section className="mb-6 rounded-2xl border border-brand/20 bg-brand-soft/30 px-5 py-4 shadow-[0_16px_40px_-34px_rgba(22,163,74,0.14)]" aria-label="Overview takeaway">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-strong" aria-hidden="true">
          <Sparkles size={15} />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-strong">At a glance</p>
          <p className="mt-1 max-w-4xl text-sm leading-relaxed text-ink">{body}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">This summary uses only the selected window and the evidence shown below. It is not a measure of customer count or overall product health.</p>
        </div>
      </div>
    </section>
  );
}

function OverviewNextStep({
  analytics,
  dataMode,
  hasMyData,
  onViewChange,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  onViewChange: (view: View) => void;
}) {
  const totals = explicitOutcomeTotals(analytics);
  let title = "Explore the example journey";
  let body = "Use the sample path to see how activity, outcomes, and evidence fit together before connecting a server.";
  let label = "See the journey";
  let icon = ListChecks;
  let view: View = "journeys";

  if (dataMode === "my" && (!hasMyData || analytics.total_events === 0)) {
    title = "Connect one server to begin";
    body = "A technical teammate can finish Setup, send one real tool call, and then your business views will start filling in.";
    label = "Open Setup";
    icon = ArrowRight;
    view = "setup";
  } else if (dataMode === "my" && analytics.insights.length > 0) {
    title = "Review the signals that need attention";
    body = "Start with the highest-priority observed signal, then open its evidence before deciding what to change.";
    label = "Review Issues";
    icon = AlertTriangle;
    view = "issues";
  } else if (dataMode === "my" && totals.started === 0) {
    title = "See how work is being used";
    body = "Activity is arriving, but explicit outcomes are not reported yet. Use the journey view to understand observed paths without assuming success or abandonment.";
    label = "See the journey";
    icon = ListChecks;
    view = "journeys";
  } else if (dataMode === "my") {
    title = "Understand who is showing up";
    body = "Use account-group and assistant signals to see where activity is coming from, then open a journey or evidence row for detail.";
    label = "See who's using it";
    icon = Users;
    view = "clients";
  }

  return (
    <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-4" aria-label="Recommended next step">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-strong">Recommended next step</p>
        <p className="mt-1 text-sm font-semibold text-ink">{title}</p>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">{body}</p>
      </div>
      <ActionButton label={label} icon={icon} onClick={() => onViewChange(view)} />
    </section>
  );
}

function ExecutiveReadout({
  analytics,
  dataMode,
  onViewChange,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  onViewChange: (view: View) => void;
}) {
  const totals = explicitOutcomeTotals(analytics);
  const activeAccounts = analytics.who_is_using_it?.active_accounts ?? null;
  const previousAccounts = analytics.who_is_using_it?.previous_period_active_accounts ?? null;
  const adoptionDelta = typeof activeAccounts === "number" && typeof previousAccounts === "number" && previousAccounts > 0
    ? (activeAccounts - previousAccounts) / previousAccounts
    : null;
  const completionRate = totals.started > 0 ? totals.completed / totals.started : null;
  const advertised = analytics.tool_adoption?.advertised ?? analytics.capability_activity?.advertised_tools ?? null;
  const observed = analytics.tool_adoption?.observed ?? null;
  const leadSignal = analytics.insights[0] ?? null;
  const example = dataMode === "example";

  return (
    <section
      className={"mb-6 rounded-2xl border bg-white p-5 shadow-[0_20px_45px_-38px_rgba(15,23,42,0.22)] sm:p-6 " + (example ? "border-brand/20" : "border-line")}
      aria-label="Executive readout"
      data-cxo-readout
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="dashboard-label text-brand-strong">Executive readout</p>
          <h2 className="mt-1 text-base font-semibold tracking-[-0.015em] text-ink">What should a business owner know right now?</h2>
        </div>
        <span className={"rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] " + (example ? "border-brand/20 bg-brand-soft text-brand-strong" : "border-line bg-paper text-faint")}>
          {example ? "Illustrative" : "Observed"}
        </span>
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Adoption</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-[-0.04em] text-ink">{activeAccounts === null ? "N/A" : fmt(activeAccounts)}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">active account groups observed{adoptionDelta === null ? " in this window" : ` · ${adoptionDelta >= 0 ? "up" : "down"} ${Math.abs(Math.round(adoptionDelta * 100))}% vs the previous window`}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Value signal</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-[-0.04em] text-ink">{completionRate === null ? "N/A" : percent(completionRate)}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">explicit work completed{typeof advertised === "number" && typeof observed === "number" ? ` · ${observed} of ${advertised} capabilities used` : " · reported outcomes only"}</p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Decision cue</p>
          <p className="mt-2 line-clamp-2 min-h-[3.5rem] text-sm font-semibold leading-snug text-ink">{leadSignal?.title || "No evidence-backed signal needs review"}</p>
          <button
            type="button"
            onClick={() => onViewChange(leadSignal ? "issues" : "capabilities")}
            className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand hover:text-brand-strong"
          >
            {leadSignal ? "Review the evidence" : "Explore capability use"}
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted">Use this row for the decision, then open the supporting view for the evidence. It never infers customer count, revenue, or success from missing events.</p>
    </section>
  );
}

function PeriodComparisonPanel({ analytics }: { analytics: Analytics }) {
  const rows = [
    {
      label: "Observed work",
      current: analytics.tool_calls,
      previous: analytics.capability_activity?.previous_period_calls ?? null,
      unit: "calls",
    },
    {
      label: "Active account groups",
      current: analytics.who_is_using_it?.active_accounts ?? null,
      previous: analytics.who_is_using_it?.previous_period_active_accounts ?? null,
      unit: "groups",
    },
  ].filter((row) => row.current !== null);

  if (!rows.length) return null;

  return (
    <section className="mb-6 border border-line bg-white p-4 sm:p-5" aria-label="Period comparison">
      <div>
        <p className="dashboard-label text-faint">Compared with the previous period</p>
        <p className="mt-1 text-sm font-semibold text-ink">Is activity moving up or down?</p>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">
          These are same-length windows returned by the analytics read model. A missing comparison means there is not enough evidence yet.
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {rows.map((row) => {
          const current = row.current as number;
          const previous = row.previous;
          const comparable = typeof previous === "number";
          const hasBaseline = comparable && previous > 0;
          const delta = hasBaseline ? (current - previous) / previous : null;
          const headline = !comparable
            ? "Not available"
            : hasBaseline
              ? `${delta! > 0 ? "↑" : delta! < 0 ? "↓" : "→"} ${Math.abs(Math.round(delta! * 100))}%`
              : current === 0
                ? "No change"
                : "No comparable baseline";
          return (
            <div key={row.label} className="border border-line bg-paper p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-ink">{row.label}</p>
                <p className="text-lg font-semibold tabular-nums text-ink">{headline}</p>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {comparable
                  ? `${fmt(current)} ${row.unit} now vs ${fmt(previous)} in the previous window.`
                  : "The previous comparison window was not returned for this view."}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Overview({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
  onViewChange,
  onViewTrace,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
  onViewChange: (view: View) => void;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
}) {
  const totals = explicitOutcomeTotals(analytics);
  // Servers built on the documented workflow() API report terminal states
  // without ever reporting a start, so completed/(completed+failed) is the only
  // rate the evidence supports. The helper says so rather than implying a start
  // denominator that was never reported.
  const terminalOutcomes = totals.completed + totals.failed;
  // "Unknown client" is the bucket for sessions that sent no client name. It is
  // not an assistant, so it is counted separately rather than inflating the KPI.
  const namedClients = analytics.clients.filter((client) => client.name && client.name !== "Unknown client");
  const unnamedClients = analytics.clients.filter((client) => !client.name || client.name === "Unknown client").reduce((total, client) => total + client.calls, 0);
  return (
    <div>
      <PageIntro
        title="Overview"
        description="See activity, explicit work outcomes, and what deserves attention next."
        question="Start here: who is showing up, what are they trying to do, did it work, and what needs attention?"
        actions={pageControls}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi
          label="Assistants using your MCP"
          value={
            namedClients.length ? fmt(namedClients.length) : "N/A"
          }
          icon={Users}
          helper={
            unnamedClients
              ? `Client names reported by observed sessions · ${plural(unnamedClients, "call", "calls")} sent no client name`
              : "Client names reported by observed sessions"
          }
        />
        <Kpi
          label="Observed work"
          value={fmt(analytics.tool_calls)}
          icon={Activity}
          helper="Bounded server activity in selected period"
        />
        <Kpi
          label="Reported completion"
          value={
            totals.started
              ? fmt(totals.completed) + " / " + fmt(totals.started)
              : terminalOutcomes
                ? fmt(totals.completed) + " / " + fmt(terminalOutcomes)
                : "N/A"
          }
          icon={Check}
          helper={
            totals.started
              ? "Reported completion · " +
                percent(totals.completed / totals.started)
              : terminalOutcomes
                ? "Terminal outcomes only · " +
                  percent(totals.completed / terminalOutcomes) +
                  " · no starts reported"
                : "No explicit completion outcome data"
          }
        />
      </div>
      <PeriodComparisonPanel analytics={analytics} />
      {analytics.founder_os && (
        <div className="mb-6">
          <FounderOSSignalPanel aggregate={analytics.founder_os.facts} dataTrust={analytics.data_trust} explicit={analytics.outcome_activity} />
        </div>
      )}
      <div className="mb-6 border border-line bg-white">
        <details>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span>Evidence quality and protocol detail</span>
            <span className="text-xs font-medium text-muted">Expand details</span>
          </summary>
          <div className="border-t border-line px-5 py-5">
            {analytics.data_trust && (
              <DataTrustPanel dataTrust={analytics.data_trust} refreshStatus={analytics.refresh_status} identitySourceCounts={analytics.founder_os?.identity_source_counts} />
            )}
            {analytics.interaction_surfaces && (
              <div className="mt-5">
                <InteractionSurfacePanel surfaces={analytics.interaction_surfaces} />
              </div>
            )}
            {analytics.protocol_signals && (
              <div className="mt-5">
                <ProtocolSignalPanel signals={analytics.protocol_signals} snapshotSummary={analytics.catalog_snapshot_summary} />
              </div>
            )}
          </div>
        </details>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(310px,.8fr)]">
        <Panel
          title="Observed work over time"
          subtitle="Bounded server activity in the selected period"
        >
          <UsageChart timeline={analytics.timeline} />
        </Panel>
        <AttentionPanel analytics={analytics} onViewChange={onViewChange} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(310px,.7fr)]">
        <Panel
          title="Sessions in selected period"
          subtitle={analytics.workflows.length > 5
            ? `${fmt(analytics.workflows.length)} observed sessions; showing the ${fmt(5)} most recent. Open supporting evidence for detail.`
            : "Observed sessions; open supporting evidence when you need more detail"}
          action={{
            label: "View evidence",
            onClick: () => onViewChange("evidence"),
          }}
        >
          <div className="divide-y divide-line">
            {analytics.workflows.slice(0, 5).map((workflow, index) => (
              <div
                key={workflow.session_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    Observed session {index + 1}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {workflow.client_name} · {plural(workflow.calls, "call", "calls")} ·{" "}
                    <span title="TrackMCP could not link these calls into one session. Compare the events in the Evidence view to follow the work.">{correlationLabel(workflow.correlation_quality)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onViewTrace(
                      workflow.session_id,
                      workflow.correlation_handle,
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  Open evidence <ChevronRight size={13} />
                </button>
              </div>
            ))}
            {!analytics.workflows.length && (
              <p className="py-7 text-sm text-muted">
                No sessions have been observed in this period.
              </p>
            )}
          </div>
        </Panel>
        <Panel
          title="Explicit work outcomes"
          subtitle="Explicit workflow outcome events only"
        >
          <div className="py-3">
            <p className="text-3xl font-semibold tracking-[-0.04em] text-ink">
              {totals.started ? fmt(totals.completed) : "N/A"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {totals.started
                ? "of " + fmt(totals.started) + " started work items with a reported outcome"
                : "No explicit workflow outcome data"}
            </p>
            <p className="mt-4 text-xs text-muted">
              Only outcomes your server explicitly reported count here; session
              activity alone is not treated as success.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function DataTrustPanel({
  dataTrust,
  refreshStatus,
  identitySourceCounts,
}: {
  dataTrust: NonNullable<Analytics["data_trust"]>;
  refreshStatus?: Analytics["refresh_status"];
  identitySourceCounts?: NonNullable<Analytics["founder_os"]>["identity_source_counts"];
}) {
  const observedThrough = dataTrust.observed_through
    ? dataTrust.observed_through.slice(0, 10)
    : "not available";
  const recencyLabel = dataTrust.observation_recency.status === "recent"
    ? "Recent observation"
    : dataTrust.observation_recency.status === "stale"
      ? "No event observed in the last 24 hours"
      : dataTrust.observation_recency.status === "no_observation"
        ? "No observed event in this window"
        : "Recency unavailable";
  return (
    <section
      className="mb-6 border border-line bg-white p-4 sm:p-5"
      aria-label="Data trust"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="dashboard-label text-faint">Data trust</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {dataTrust.truncated ? "Bounded scan; results may be incomplete" : "Bounded scan complete"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            This describes the evidence returned by the selected query. Recency is an evidence watermark, not a service-health claim.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 border border-line bg-paper px-2.5 py-1.5 text-[11px] font-semibold text-muted">
          <Info size={13} /> {fmt(dataTrust.returned_event_count)} events returned
        </span>
      </div>
      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-faint">Evidence window</dt>
          <dd className="mt-1 font-medium text-ink">
            {dataTrust.query_since.slice(0, 10)} → {dataTrust.query_until.slice(0, 10)}
          </dd>
        </div>
        <div>
          <dt className="text-faint">Activity observed</dt>
          <dd className="mt-1 font-medium text-ink">{fmt(dataTrust.source_event_count)}</dd>
        </div>
        <div>
          <dt className="text-faint">Observed through</dt>
          <dd className="mt-1 font-medium text-ink">{observedThrough}</dd>
        </div>
        <div>
          <dt className="text-faint">Activity recency</dt>
          <dd className="mt-1 font-medium text-ink">{recencyLabel}</dd>
        </div>
      </dl>
      {identitySourceCounts && (
        <div className="mt-4 border-t border-line pt-4" aria-label="Identity evidence">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">Identity evidence</p>
            <span className="text-[11px] text-faint">event-weighted, not unique people</span>
          </div>
          <div className="mt-2 grid gap-2 text-[11px] text-muted sm:grid-cols-2">
            <span>Account-grouped activity {fmt(identitySourceCounts.resolver)}</span>
            <span>Unresolved {fmt(identitySourceCounts.unresolved)}</span>
          </div>
        </div>
      )}
      {refreshStatus && (
        <div className="mt-4 border-t border-line pt-4" aria-label="Refresh worker status">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">Dashboard refresh</p>
            <span className={`text-[11px] font-semibold ${refreshStatus.status === "degraded" ? "text-amber-700" : "text-muted"}`}>{refreshStatus.status.replaceAll("_", " ")}</span>
          </div>
          <div className="mt-2 grid gap-2 text-[11px] text-muted sm:grid-cols-4">
            <span>Queued {fmt(refreshStatus.queued)}</span>
            <span>Retryable {fmt(refreshStatus.retryable)}</span>
            <span>Failed {fmt(refreshStatus.failed)}</span>
            <span>Max lag {refreshStatus.max_queue_lag_ms == null ? "N/A" : `${Math.round(refreshStatus.max_queue_lag_ms / 1000)}s`}</span>
          </div>
          {refreshStatus.worker_health && (
            <div className="mt-3 grid gap-2 text-[11px] text-muted sm:grid-cols-4" aria-label="Dashboard refresh checks">
              {refreshStatus.worker_health.map((finding) => {
                const tone = finding.state === "critical" ? "text-red-700" : finding.state === "warning" ? "text-amber-700" : finding.state === "normal" ? "text-emerald-700" : "text-faint";
                const value = finding.value === null ? "N/A" : finding.unit === "ratio" ? `${Math.round(finding.value * 100)}%` : finding.unit === "minutes" ? `${Math.round(finding.value * 10) / 10}m` : fmt(finding.value);
                return <span key={finding.metric} className={tone}>{finding.metric.replaceAll("_", " ")}: {finding.state.replaceAll("_", " ")} · {value}</span>;
              })}
            </div>
          )}
          {refreshStatus.status === "degraded" && <p className="mt-2 text-[11px] text-amber-700">Some dashboard refresh jobs are queued, retrying, running, or failed. These metrics may be stale until the refresh catches up.</p>}
          <p className="mt-2 text-[11px] text-faint">Refresh metrics are bounded to the latest 100 workspace jobs; no job is evidence of no customer activity.</p>
        </div>
      )}
    </section>
  );
}

function FounderOSSignalPanel({
  aggregate,
  dataTrust,
  explicit,
}: {
  aggregate: NonNullable<Analytics["founder_os"]>["facts"];
  dataTrust?: Analytics["data_trust"];
  explicit?: Analytics["outcome_activity"];
}) {
  const factTotal =
    aggregate.outcomes.completed +
    aggregate.outcomes.failed +
    aggregate.outcomes.pending +
    aggregate.outcomes.unknown +
    aggregate.outcomes.not_observable;
  const outcomeLabels = [
    ["completed", "Completed"],
    ["failed", "Failed"],
    ["pending", "Pending"],
    ["unknown", "Unknown"],
    ["not_observable", "Not observable"],
  ] as const;
  const qualityLabels = [
    ["observed", "Observed"],
    ["inferred", "Inferred"],
    ["insufficient_data", "Insufficient data"],
    ["conflicting", "Conflicting"],
  ] as const;
  return (
    <Panel
      title="Outcome evidence"
      subtitle={`The outcome state below is a per-event classification over ${fmt(factTotal)} events; the explicit outcomes block is what your server reported through the workflow API. Unknown or missing outcomes are never counted as success.`}
    >
      {explicit && (
        <div className="mb-5 border border-line bg-paper p-4">
          <p className="dashboard-label text-faint">Explicit outcomes reported by your server</p>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:max-w-md">
            <div>
              <p className="text-lg font-semibold tracking-[-0.03em] text-ink">{fmt(explicit.completed)}</p>
              <p className="mt-1 text-[11px] leading-tight text-muted">Completed</p>
            </div>
            <div>
              <p className="text-lg font-semibold tracking-[-0.03em] text-ink">{fmt(explicit.failed)}</p>
              <p className="mt-1 text-[11px] leading-tight text-muted">Failed</p>
            </div>
            <div>
              <p className="text-lg font-semibold tracking-[-0.03em] text-ink">{explicit.completion_rate == null ? "N/A" : percent(explicit.completion_rate)}</p>
              <p className="mt-1 text-[11px] leading-tight text-muted">Completion</p>
            </div>
          </div>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="dashboard-label text-faint">Per-event classification ({fmt(factTotal)} events)</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {outcomeLabels.map(([key, label]) => (
              <div key={key} className="border border-line bg-paper p-3">
                <p className="text-lg font-semibold tracking-[-0.03em] text-ink">
                  {fmt(aggregate.outcomes[key])}
                </p>
                <p className="mt-1 text-[11px] leading-tight text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="dashboard-label text-faint">Evidence quality</p>
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
            {qualityLabels.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 border-b border-line py-2 text-xs">
                <span className="text-muted">{label}</span>
                <span className="font-semibold text-ink">{fmt(aggregate.evidence_quality[key])}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            {aggregate.unresolved_facts
              ? `${fmt(aggregate.unresolved_facts)} fact${aggregate.unresolved_facts === 1 ? "" : "s"} still need a definitive outcome.`
              : "No unresolved facts in the selected period."}
          </p>
          {dataTrust && (
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              Evidence window: {dataTrust.query_since.slice(0, 10)} to {dataTrust.query_until.slice(0, 10)} · {fmt(dataTrust.returned_event_count)} events returned
              {dataTrust.truncated ? " · scan limit reached; results may be incomplete" : " · bounded scan complete"}.
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function ProtocolSignalPanel({
  signals,
  snapshotSummary,
}: {
  signals: NonNullable<Analytics["protocol_signals"]>;
  snapshotSummary?: Analytics["catalog_snapshot_summary"];
}) {
  const rows = [
    ["Progress", signals.progress],
    ["Cancelled", signals.cancelled],
    ["Catalog changed", signals.catalog_changed],
    ["Resource changed", signals.resource_changed],
    ["Subscriptions started", signals.subscription_started],
    ["Subscriptions stopped", signals.subscription_stopped],
    ["Other notifications", signals.notification],
  ] as const;
  return (
    <section className="mb-6 border border-line bg-white p-4 sm:p-5" aria-label="Protocol lifecycle signals">
      <div>
        <p className="dashboard-label text-faint">Protocol lifecycle</p>
        <h3 className="mt-1 text-sm font-semibold text-ink">Signals observed at the server boundary</h3>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">
          Notifications and subscriptions describe protocol activity. They are not tool success, workflow completion, or uptime evidence.
        </p>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-5">
        {rows.map(([label, value]) => (
          <div key={label} className="border border-line bg-paper p-3">
            <p className="text-[11px] text-muted">{label}</p>
            <p className="mt-1 text-lg font-semibold text-ink">{fmt(value)}</p>
          </div>
        ))}
      </div>
      {signals.catalog_change_kinds && (
        <p className="mt-3 text-[11px] text-muted">
          Catalog changes by surface: tools {fmt(signals.catalog_change_kinds.tools)} · resources {fmt(signals.catalog_change_kinds.resources)} · resource templates {fmt(signals.catalog_change_kinds.resource_templates)} · prompts {fmt(signals.catalog_change_kinds.prompts)}. These are notification-family counts, not snapshot versions.
        </p>
      )}
          {snapshotSummary && (
            <p className="mt-2 text-[11px] text-muted">
              Versioned snapshots: {fmt(snapshotSummary.versions)} · changed {fmt(snapshotSummary.changed_versions)} · computed diffs {fmt(snapshotSummary.diff_computed)} · truncated {fmt(snapshotSummary.truncated_versions)}{snapshotSummary.page_bounded ? " · page bounded" : ""}. Notification counts use the bounded evidence join below when a unique same-scope snapshot exists.
            </p>
          )}
      {snapshotSummary?.notification_correlations && snapshotSummary.notification_correlations.some((row) => row.notifications > 0) && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-[11px] font-medium text-muted">Bounded notification-to-snapshot evidence</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            A match requires the same server, environment, and catalog family within a ten-minute window. Ambiguous matches stay unresolved; this is correlation evidence, not proof that a notification caused a snapshot.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-4">
            {snapshotSummary.notification_correlations.filter((row) => row.notifications > 0).map((row) => (
              <div key={row.kind} className="border border-line bg-paper p-2 text-[11px]">
                <p className="font-medium capitalize text-ink">{row.kind.replace("_", " ")}</p>
                <p className="mt-1 text-muted">{fmt(row.matched_notifications)} matched · {fmt(row.ambiguous_notifications)} ambiguous · {fmt(row.unmatched_notifications)} unmatched</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {signals.timeline && signals.timeline.length > 0 && (
        <div className="mt-4 overflow-x-auto border-t border-line pt-4">
          <p className="text-[11px] font-medium text-muted">Daily signal timeline</p>
          <table className="mt-2 min-w-full text-left text-[11px]" aria-label="Daily protocol signal timeline">
            <thead className="text-faint"><tr><th className="px-2 py-1 font-medium">Date</th><th className="px-2 py-1 font-medium">Progress</th><th className="px-2 py-1 font-medium">Cancelled</th><th className="px-2 py-1 font-medium">Catalog/resource</th><th className="px-2 py-1 font-medium">Subscriptions</th><th className="px-2 py-1 font-medium">Total</th></tr></thead>
            <tbody>{signals.timeline.slice(-14).map((day) => <tr key={day.date} className="border-t border-line"><td className="px-2 py-1 font-mono text-faint">{day.date}</td><td className="px-2 py-1 text-body">{fmt(day.progress)}</td><td className="px-2 py-1 text-body">{fmt(day.cancelled)}</td><td className="px-2 py-1 text-body">{fmt(day.catalog_changed + day.resource_changed)}</td><td className="px-2 py-1 text-body">{fmt(day.subscription_started + day.subscription_stopped)}</td><td className="px-2 py-1 font-medium text-ink">{fmt(day.observed_events)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted">{fmt(signals.observed_events)} lifecycle signals in the selected window · bounded metadata only</p>
    </section>
  );
}

function InteractionSurfacePanel({
  surfaces,
}: {
  surfaces: NonNullable<Analytics["interaction_surfaces"]>;
}) {
  const rows = [
    ["Resources", surfaces.resources],
    ["Prompts", surfaces.prompts],
  ] as const;
  return (
    <section className="mb-6 border border-line bg-white p-4 sm:p-5" aria-label="Protocol interaction surfaces">
      <div>
        <p className="dashboard-label text-faint">Protocol surfaces</p>
        <h3 className="mt-1 text-sm font-semibold text-ink">Observed resources and prompts</h3>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted">
          These are server-boundary method observations. They are not unique resources,
          prompts, completions, or uptime claims; identifiers and prompt arguments stay redacted.
        </p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="border border-line bg-paper p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-ink">{label}</span>
              <span className="font-mono text-xs text-brand-strong">{fmt(value.events)} events</span>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              {value.methods.length ? value.methods.join(", ") : "No observed methods in this window."}
            </p>
            <p className="mt-2 text-[11px] text-muted">
              {fmt(value.entity_count)} bounded hashed entit{value.entity_count === 1 ? "y" : "ies"} observed
            </p>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-2 text-[11px] text-muted">
              <span>Reads</span><span className="text-right font-medium text-ink">{fmt(value.entity_analytics.read_events)}</span>
              <span>Successful</span><span className="text-right font-medium text-ink">{fmt(value.entity_analytics.successful_reads)}</span>
              <span>Failed</span><span className="text-right font-medium text-ink">{fmt(value.entity_analytics.failed_reads)}</span>
              <span>Needs input</span><span className="text-right font-medium text-ink">{fmt(value.entity_analytics.input_required_reads)}</span>
            </div>
            {value.entity_analytics.transport_breakdown.length > 0 && <div className="mt-3 border-t border-line pt-2"><p className="text-[10px] uppercase tracking-[0.08em] text-faint">Transport coverage</p><div className="mt-1 space-y-1">{value.entity_analytics.transport_breakdown.slice(0, 5).map((item) => <div key={item.transport} className="flex items-center justify-between gap-2 text-[11px]"><span className="text-muted">{formatTransport(item.transport)}</span><span className="text-right text-ink">{fmt(item.read_events)} reads · {fmt(item.successful_reads)} ok · {fmt(item.failed_reads)} failed</span></div>)}</div></div>}
            <p className="mt-2 text-[10px] uppercase tracking-[0.08em] text-faint">
              {value.entity_analytics.status === "available"
                ? "Durable read projection"
                : value.entity_analytics.status === "no_rows"
                  ? "No durable reads in this window"
                  : "Durable read schema unavailable"}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function AttentionPanel({
  analytics,
  onViewChange,
}: {
  analytics: Analytics;
  onViewChange: (view: View) => void;
}) {
  // Legacy insight payloads intentionally retain the fallback wording: confidence: not provided.
  const insufficient =
    analytics.total_events === 0 || analytics.tool_calls === 0;
  return (
    <Panel
      title="Needs attention"
      subtitle="Observed patterns are separate from confirmed incidents"
    >
      <div className="flex min-h-[320px] max-h-[320px] flex-col">
        <div
          className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2"
          aria-label="Needs attention signals"
        >
          {analytics.insights.length ? (
            analytics.insights.map((insight) => (
              <div
                key={insight.title}
                className="border border-amber-200 bg-amber-50/70 p-4"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    size={17}
                    className="mt-0.5 shrink-0 text-amber-700"
                  />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                      Observed signal
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      {insight.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {insight.detail}
                    </p>
                    <InsightEvidence insight={insight} />
                    {insight.suggested_action && <p className="mt-2 text-[11px] leading-relaxed text-muted"><strong>Suggested next step:</strong> {insight.suggested_action}</p>}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="border border-line bg-paper p-4">
              <p className="text-sm font-semibold text-ink">
                {insufficient
                  ? "Insufficient data to identify an issue"
                  : "No actionable signals yet."}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {insufficient
                  ? "More observed activity may be required. This is not a confirmed healthy state."
                  : "No insight was returned for the selected period. This is not a freshness or health claim."}
              </p>
            </div>
          )}
        </div>
        <div className="mt-3 shrink-0">
          <ActionButton
            label={analytics.insights.length ? "Review Issues" : "See Journeys"}
            icon={analytics.insights.length ? AlertTriangle : ListChecks}
            onClick={() =>
              onViewChange(analytics.insights.length ? "issues" : "journeys")
            }
          />
        </div>
      </div>
    </Panel>
  );
}

function InsightEvidence({ insight }: { insight: NonNullable<Analytics["insights"]>[number] }) {
  return (
    <details className="mt-3 border-t border-amber-200 pt-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        Why this signal is shown
      </summary>
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        Evidence basis: API insight · affected volume: {insight.affected_volume == null ? "not provided" : fmt(insight.affected_volume)} · eligible volume: {insight.eligible_volume == null ? "not provided" : fmt(insight.eligible_volume)} · confidence: {insight.confidence || "not provided"} · {insight.metric}{insight.threshold ? ` · threshold: ${Object.entries(insight.threshold).slice(0, 3).map(([key, value]) => `${key.replaceAll("_", " ")} ${value}`).join(", ")}` : ""}
      </p>
    </details>
  );
}

function JourneysView({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
  onViewChange,
  onViewTrace,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
  onViewChange: (view: View) => void;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
}) {
  const totals = explicitOutcomeTotals(analytics);
  const journeyStepLabel = (step: string) => analytics.tools.find((tool) => tool.name === step)?.description?.trim() || humanizeCapability(step);
  const journeyPathLabel = (path: string[]) => path.map(journeyStepLabel).join(" → ");
  return (
    <div>
      <PageIntro
        title="The journey"
        description="Understand what work is being attempted and where it stops. Completion uses explicit workflow outcomes only."
        question="Where does a real piece of work start, continue, pause, or stop?"
        actions={pageControls}
      />
      {!analytics.journey_activity && (
        <StateNote
          title={dataMode === "my" ? "Journey evidence will appear after connection" : "Journey evidence is unavailable"}
          body={dataMode === "my"
            ? "After your server reports linked work steps, this view will show common paths, explicit stops, pauses, and observed retries. No example or inferred funnel is substituted."
            : "The current analytics response did not include journey evidence. No example or inferred funnel is substituted."}
          action={dataMode === "my" ? <a href="/dashboard?view=setup&data=my" className="mt-3 inline-flex cursor-pointer items-center rounded-md bg-brand-strong px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open Setup</a> : undefined}
        />
      )}
      {analytics.journey_activity && <>
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Observed paths" value={fmt(analytics.journey_activity.interaction_count)} icon={Route} helper="A call without a session id counts as its own path" />
          <Kpi label="Typical steps per piece of work" value={analytics.journey_activity.typical_journey_length == null ? "N/A" : fmt(analytics.journey_activity.typical_journey_length)} icon={ListChecks} helper="Median observed steps" />
          <Kpi label="Work waiting for an answer" value={fmt(analytics.journey_activity.stalled_interactions)} icon={Info} helper="Explicit needs-input states" />
          <Kpi label="Work that resumed after a pause" value={fmt(analytics.journey_activity.resumed_after_stall)} icon={RotateCcw} helper="Observed retry evidence" />
        </div>
        <div className="mb-6 grid gap-6 xl:grid-cols-2">
          <Panel title="Common paths" subtitle="The most common observed ways work moves through the server">
            <div className="divide-y divide-line">{analytics.journey_activity.common_paths.length ? analytics.journey_activity.common_paths.map((path) => <div key={path.path.join("|")} className="py-3"><div className="flex items-center justify-between gap-3"><p className="text-xs text-ink" title={path.path.join(" → ")}>{journeyPathLabel(path.path)}</p><span className="text-xs text-muted">{fmt(path.interactions)} · {path.share == null ? "N/A" : `${Math.round(path.share * 100)}%`}</span></div></div>) : <StateNote title="No common paths yet" body="No multi-step tool interactions were observed in this period." />}</div>
          </Panel>
          <Panel title="Where work stops" subtitle="Only explicit error or input-required evidence is classified">
            <div className="divide-y divide-line">{analytics.journey_activity.drop_off.length ? analytics.journey_activity.drop_off.map((path) => <div key={path.path.join("|")} className="py-3"><p className="text-xs text-ink" title={path.path.join(" → ")}>{journeyPathLabel(path.path)}</p><p className="mt-1 text-[11px] capitalize text-muted">{path.terminal_evidence.replaceAll("_", " ")} · {plural(path.interactions, "interaction", "interactions")}</p></div>) : <StateNote title="No path-stop evidence yet" body="A missing terminal event is not treated as abandonment." />}</div>
          </Panel>
          <Panel title="How far work gets" subtitle="Observed reach by step; a missing next step is not abandonment">
            <div className="space-y-3">{analytics.journey_activity.funnel.length ? analytics.journey_activity.funnel.map((step) => <div key={step.step}><div className="mb-1 flex items-center justify-between gap-3"><p className="text-xs text-ink" title={step.step}>{journeyStepLabel(step.step)}</p><span className="text-xs text-muted">{fmt(step.reached)} · {step.share == null ? "N/A" : `${Math.round(step.share * 100)}%`}</span></div><div className={`h-2 overflow-hidden rounded-full ${step.share == null ? "bg-line" : "bg-mist"}`} aria-label={step.share == null ? "Journey reach unavailable" : `Journey reach ${Math.round(step.share * 100)}%`}>{step.share != null && <div className="h-full rounded-full dashboard-chart-green" style={{ width: `${Math.max(0, Math.min(100, step.share * 100))}%` }} />}</div></div>) : <StateNote title="No funnel evidence yet" body="A funnel is shown only when an observed path has bounded interaction evidence." />}</div>
            {analytics.journey_activity.funnel.length > 0 && <details className="mt-3 rounded-lg border border-line bg-paper/50"><summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">View journey reach as a table</summary><div className="overflow-x-auto border-t border-line"><table className="min-w-[420px] text-left text-xs"><caption className="sr-only">Observed journey reach by step</caption><thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th scope="col" className="px-3 py-2 font-semibold">Step</th><th scope="col" className="px-3 py-2 text-right font-semibold">Reached</th><th scope="col" className="px-3 py-2 text-right font-semibold">Share</th></tr></thead><tbody className="divide-y divide-line">{analytics.journey_activity.funnel.map((step) => <tr key={`${step.step}-table`} className="bg-white/70"><th scope="row" className="px-3 py-2 font-medium text-ink" title={step.step}>{journeyStepLabel(step.step)}</th><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(step.reached)}</td><td className="px-3 py-2 text-right tabular-nums text-muted">{step.share == null ? "N/A" : `${Math.round(step.share * 100)}%`}</td></tr>)}</tbody></table></div></details>}
          </Panel>
          <Panel title="Pause → resume" subtitle="Work that needed more information and whether it resumed">
            <div className="divide-y divide-line">{analytics.journey_activity.stall_retry.length ? analytics.journey_activity.stall_retry.map((item) => <div key={item.step} className="flex items-center justify-between gap-3 py-3"><div><p className="text-xs text-ink" title={item.step}>{journeyStepLabel(item.step)}</p><p className="mt-1 text-[11px] text-muted">{plural(item.interactions, "input-required interaction", "input-required interactions")}</p></div><span className="text-xs text-muted">{item.status === "resumed" ? "Retry observed" : "No retry observed"}</span></div>) : <StateNote title="No stall evidence yet" body="Only explicit input-required states are shown." />}</div>
          </Panel>
        </div>
        <p className="mb-6 text-[11px] leading-relaxed text-faint">{analytics.journey_activity.limitation}</p>
      </>}
      <Panel
        title="Explicit workflow outcomes"
        subtitle={
          totals.started
            ? fmt(totals.completed) +
              " completed of " +
              fmt(totals.started) +
              " started · source: workflow outcome events"
            : "No explicit workflow outcome data"
        }
        action={{
          label: "Open evidence",
          onClick: () => onViewChange("evidence"),
        }}
      >
        <div
          className="overflow-x-auto"
          role="region"
          aria-label="Scrollable table"
        >
          <p className="mb-3 text-[11px] text-faint">
            Scroll horizontally to inspect all columns.
          </p>
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              <tr>
                <th className="pb-3">Journey</th>
                <th className="pb-3">Started</th>
                <th className="pb-3">Completed</th>
                <th className="pb-3">Failed</th>
                <th className="pb-3">Unresolved</th>
                <th className="pb-3">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {analytics.outcomes.map((outcome) => (
                <tr key={outcome.name}>
                  <td className="py-4 text-xs text-ink" title={outcome.name}>
                    {humanizeCapability(outcome.name)}
                  </td>
                  <td className="py-4 text-muted">{fmt(outcome.started)}</td>
                  <td className="py-4 text-muted">{fmt(outcome.completed)}</td>
                  <td className="py-4 text-muted">{fmt(outcome.failed)}</td>
                  <td className="py-4 text-muted">
                    {fmt(outcome.unresolved)}
                  </td>
                  <td className="py-4 text-muted">
                    {outcome.started
                      ? percent(outcome.completed / outcome.started)
                      : "N/A"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!analytics.outcomes.length && (
            <p className="py-8 text-sm text-muted">
              No explicit workflow outcome data. Sessions are not completion
              evidence.
            </p>
          )}
          {analytics.outcomes.length > 0 && totals.unresolved > 0 && (
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Unresolved means an explicit workflow start has no matching
              completed or failed terminal event. It is not abandonment and
              does not infer why a workflow stopped.
            </p>
          )}
        </div>
      </Panel>
      <div className="mt-6">
        <Panel
          title="Observed work in selected period"
          subtitle="A session list is not an active-connection count"
        >
          <div className="divide-y divide-line">
            {analytics.workflows.map((workflow) => (
              <div
                key={workflow.session_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-mono text-xs text-ink">
                    {workflow.session_id}
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    {workflow.client_name} · {plural(workflow.calls, "call", "calls")} ·{" "}
                    <span title="TrackMCP could not link these calls into one session. Compare the events in the Evidence view to follow the work.">{correlationLabel(workflow.correlation_quality)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onViewTrace(
                      workflow.session_id,
                      workflow.correlation_handle,
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                          Open evidence <ChevronRight size={13} />
                </button>
              </div>
            ))}
            {!analytics.workflows.length && (
              <p className="py-8 text-sm text-muted">
                No observed sessions in this period.
              </p>
            )}
          </div>
        </Panel>
      </div>
      <details className="mt-6 rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span>Technical task evidence <span className="ml-2 text-xs font-normal text-muted">Optional detail for engineering teams</span></span>
          <span className="text-xs font-medium text-brand-strong">Expand details</span>
        </summary>
        <div className="border-t border-line px-5 pb-5">
        <Panel
          title="Async task evidence"
          subtitle="Explicit task states observed by the server; opaque handles protect task identifiers"
        >
          {analytics.founder_os?.tasks?.length ? (
            <div className="overflow-x-auto" role="region" aria-label="Async task evidence">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
                  <tr>
                    <th className="pb-3">Task handle</th>
                    <th className="pb-3">Latest state</th>
                    <th className="pb-3">Observations</th>
                    <th className="pb-3">Evidence</th>
                    <th className="pb-3">Last observed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analytics.founder_os.tasks.map((task) => (
                    <tr key={task.task_id_hash}>
                      <td className="py-3 font-mono text-xs text-ink">{task.task_id_hash.slice(0, 12)}…</td>
                      <td className="py-3 capitalize text-muted">{task.state.replaceAll("_", " ")}</td>
                      <td className="py-3 text-muted">{fmt(task.observations)}</td>
                      <td className="py-3 capitalize text-muted">{task.evidence_quality.replaceAll("_", " ")}</td>
                      <td className="py-3 text-muted">{fmtObservedAt(task.last_observed_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[11px] leading-relaxed text-muted">
                A task reaching a protocol terminal state does not prove that a customer&apos;s business goal succeeded. Missing task events are not classified as abandonment.
              </p>
            </div>
          ) : (
            <StateNote
              title="No explicit task evidence"
              body="TrackMCP will show a task here only when the server emits a bounded task identifier and an explicit state. No task row does not mean that work was abandoned."
            />
          )}
        </Panel>
        </div>
      </details>
    </div>
  );
}

function CapabilitiesView({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
  onViewTrace,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
}) {
  const [selectedToolName, setSelectedToolName] = useState<string | null>(null);
  const activity = analytics.capability_activity;
  const selectedTool = activity?.tool_details.find((tool) => tool.tool_name === selectedToolName) || null;
  return (
    <div>
      <PageIntro
        title="What they're doing"
        description="See what the server offers and which capabilities are observed in use."
        question="Which features are people actually using, and where is adoption concentrated?"
        actions={pageControls}
      />
      {activity && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Feature activity" value={fmt(activity.total_calls)} icon={Activity} helper={`${analytics.range_days}-day window`} />
            <Kpi label="Feature activity, previous period" value={fmt(activity.previous_period_calls)} icon={TrendingUp} helper="Same-length comparison window" />
            <Kpi label="Error rate" value={activity.overall_error_rate === null ? "N/A" : percent(activity.overall_error_rate)} icon={ShieldCheck} helper="Explicit errors only; not a diagnosis" />
            <Kpi label="Features used per account group" value={activity.avg_tools_used_per_account === null ? "N/A" : activity.avg_tools_used_per_account.toFixed(1)} icon={Blocks} helper={`Privacy-safe account groups · ${plural(activity.advertised_tools, "capability observed", "capabilities observed")}`} />
          </div>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Most-used features" subtitle={`Top ${Math.min(8, analytics.tools.length)} of ${fmt(analytics.tools.length)} capabilities by observed calls`}>
              <div className="space-y-3">
                {analytics.tools.slice(0, 8).map((tool) => {
                  const share = analytics.tool_calls ? tool.calls / analytics.tool_calls : 0;
                  return <button type="button" key={tool.name} onClick={() => setSelectedToolName(tool.name)} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><div className="min-w-0"><div className="flex justify-between gap-3 text-sm"><span className="truncate font-medium text-ink">{tool.description?.trim() || humanizeCapability(tool.name)}</span><span className="text-muted">{fmt(tool.calls)}</span></div><p className="mt-1 truncate font-mono text-[10px] text-faint" title={tool.name}>{tool.name}</p><div className="mt-1 h-2 bg-paper"><div className="h-full bg-brand" style={{ width: `${Math.min(100, share * 100)}%` }} /></div></div><span className="text-xs text-faint">{percent(share)}</span></button>;
                })}
                {!analytics.tools.length && <p className="py-6 text-sm text-muted">{analytics.tool_calls > 0 ? `${fmt(analytics.tool_calls)} tool-call events were observed, but no capability name was reported.` : "No tool calls were observed in this period."}</p>}
              </div>
            </Panel>
            <Panel title="Breadth of adoption" subtitle="How many distinct features privacy-safe account groups used">
              <div className="space-y-3">
                {activity.adoption_distribution.map((item) => <div key={item.bucket} className="flex items-center justify-between border-b border-line pb-2 text-sm"><span className="text-ink">{item.bucket}</span><span className="text-muted">{plural(item.accounts, "account group", "account groups")}</span></div>)}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-faint">Activity without an optional account-group signal is excluded from this distribution. TrackMCP never turns missing identity evidence into a named customer.</p>
            </Panel>
          </div>
          <details className="mt-4 rounded-2xl border border-line bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <span>Technical protocol evidence <span className="ml-2 text-xs font-normal text-muted">Optional detail for engineering teams</span></span>
              <span className="text-xs font-medium text-brand-strong">Expand details</span>
            </summary>
            <div className="border-t border-line px-5 pb-5">
          {analytics.protocol_family_activity?.length ? <div className="mt-4"><Panel title="Modern protocol activity" subtitle="Bounded observations by MCP capability family"><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{analytics.protocol_family_activity.map((item) => <div key={item.family} className="border border-line bg-paper px-3 py-3"><p className="text-[11px] uppercase tracking-[0.08em] text-faint">{item.family.replace("_", " ")}</p><p className="mt-1 text-xl font-semibold text-ink">{fmt(item.observations)}</p><p className="mt-1 text-[11px] text-muted">bounded observations</p></div>)}</div><p className="mt-3 text-xs leading-relaxed text-faint">Counts describe observed protocol metadata, not customer demand or successful business outcomes.</p></Panel></div> : null}
          {analytics.protocol_family_outcomes?.length ? <p className="mt-2 text-xs text-faint">Matched counts are same-family request/response pairs using an in-memory hash of an explicit interaction handle; no identifier or payload is returned.</p> : null}
          {analytics.protocol_capability_gaps?.length ? <p className="mt-2 text-xs text-faint">Capability gaps: {analytics.protocol_capability_gaps.map((gap) => `${gap.family} ${fmt(gap.requests_without_advertisement)}`).join(" · ")}. These are negotiation signals, not peer rejection or support claims.</p> : null}
          {analytics.protocol_decisions && <div className="mt-4"><Panel title="Explicit protocol decisions" subtitle="Metadata-only sampling and elicitation actions"><div className="overflow-x-auto"><table className="min-w-full text-left text-xs"><thead className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th className="px-2 py-2">Family</th><th className="px-2 py-2">Accept</th><th className="px-2 py-2">Decline</th><th className="px-2 py-2">Cancel</th></tr></thead><tbody className="divide-y divide-line"><tr><td className="px-2 py-2 font-medium text-ink">Elicitation</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.elicitation.accept)}</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.elicitation.decline)}</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.elicitation.cancel)}</td></tr><tr><td className="px-2 py-2 font-medium text-ink">Sampling</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.sampling.accept)}</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.sampling.decline)}</td><td className="px-2 py-2 text-muted">{fmt(analytics.protocol_decisions.sampling.cancel)}</td></tr></tbody></table></div><p className="mt-3 text-xs leading-relaxed text-faint">{analytics.protocol_decisions.limitation}</p></Panel></div>}
          {analytics.protocol_family_outcomes?.length ? <div className="mt-4"><Panel title="Modern protocol outcomes" subtitle="Metadata-only outcome states by capability family"><div className="overflow-x-auto"><table className="min-w-full text-left text-xs"><thead className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th className="px-2 py-2">Family</th><th className="px-2 py-2">Advertised</th><th className="px-2 py-2">Observed</th><th className="px-2 py-2">Requests</th><th className="px-2 py-2">Responses</th><th className="px-2 py-2">Matched</th><th className="px-2 py-2">Negotiated</th><th className="px-2 py-2">No advertisement</th><th className="px-2 py-2">Unknown</th><th className="px-2 py-2">Completed</th><th className="px-2 py-2">Error</th><th className="px-2 py-2">Input required</th><th className="px-2 py-2">Unknown outcome</th></tr></thead><tbody className="divide-y divide-line">{analytics.protocol_family_outcomes.map((item) => <tr key={item.family}><td className="px-2 py-2 font-medium text-ink">{item.family.replace("_", " ")}</td><td className="px-2 py-2 text-muted">{item.capability_advertised === null ? "N/A" : item.capability_advertised ? "Yes" : "No"}</td><td className="px-2 py-2 text-muted">{fmt(item.observations)}</td><td className="px-2 py-2 text-muted">{fmt(item.requests)}</td><td className="px-2 py-2 text-muted">{fmt(item.responses)}</td><td className="px-2 py-2 text-muted">{fmt(item.matched)}</td><td className="px-2 py-2 text-muted">{fmt(item.matched_advertised)}</td><td className="px-2 py-2 text-muted">{fmt(item.matched_without_advertisement)}</td><td className="px-2 py-2 text-muted">{fmt(item.matched_unknown)}</td><td className="px-2 py-2 text-muted">{fmt(item.completed)}</td><td className="px-2 py-2 text-muted">{fmt(item.errors)}</td><td className="px-2 py-2 text-muted">{fmt(item.input_required)}</td><td className="px-2 py-2 text-muted">{fmt(item.unknown)}</td></tr>)}</tbody></table></div><p className="mt-3 text-xs leading-relaxed text-faint">Negotiated pairs use an explicit capability advertisement from the same bounded server scope. No-advertisement and unknown pairs remain visible as negotiation evidence, not support or business-outcome claims. This does not prove feature support or business completion. Requests and responses are counted from explicit metadata roles and never contain payloads.</p>{analytics.protocol_family_outcome_source && <p className="mt-1 text-[11px] text-faint">Evidence source: {analytics.protocol_family_outcome_source === "durable_facts" ? "durable semantic facts" : "bounded event window"}.</p>}</Panel></div> : null}
          {analytics.protocol_transport_outcomes?.length ? <div className="mt-4"><Panel title="MRTR transport coverage" subtitle="Bounded lifecycle evidence by observed transport"><div className="overflow-x-auto"><table className="min-w-full text-left text-xs"><thead className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th className="px-2 py-2">Transport</th><th className="px-2 py-2">Observed</th><th className="px-2 py-2">Requests</th><th className="px-2 py-2">Responses</th><th className="px-2 py-2">Matched</th><th className="px-2 py-2">Completed</th><th className="px-2 py-2">Input required</th></tr></thead><tbody className="divide-y divide-line">{analytics.protocol_transport_outcomes.map((item) => <tr key={`${item.transport}-${item.observations}`}><td className="px-2 py-2 font-medium text-ink">{item.transport}</td><td className="px-2 py-2 text-muted">{fmt(item.observations)}</td><td className="px-2 py-2 text-muted">{fmt(item.requests)}</td><td className="px-2 py-2 text-muted">{fmt(item.responses)}</td><td className="px-2 py-2 text-muted">{fmt(item.matched)}</td><td className="px-2 py-2 text-muted">{fmt(item.completed)}</td><td className="px-2 py-2 text-muted">{fmt(item.input_required)}</td></tr>)}</tbody></table></div><p className="mt-3 text-xs leading-relaxed text-faint">Transport labels are caller-verified metadata. Unknown means the event did not include a supported transport label; no transport is inferred.</p></Panel></div> : null}
          {analytics.protocol_mrtr_linkage && <div className="mt-4"><Panel title="MRTR linkage evidence" subtitle="Privacy-safe multi-round-trip metadata"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Kpi label="Request-state hashes" value={fmt(analytics.protocol_mrtr_linkage.request_state_hashes)} icon={KeyRound} helper="One-way only" /><Kpi label="Interaction hashes" value={fmt(analytics.protocol_mrtr_linkage.interaction_hashes)} icon={Route} helper="Opaque linkage" /><Kpi label="Retry links" value={fmt(analytics.protocol_mrtr_linkage.retry_links)} icon={RotateCcw} helper="Allowlisted IDs" /><Kpi label="Matched pairs" value={fmt(analytics.protocol_mrtr_linkage.matched_pairs)} icon={Check} helper="Explicit evidence" /></div><p className="mt-3 text-xs leading-relaxed text-faint">{analytics.protocol_mrtr_linkage.limitation}</p></Panel></div>}
          {analytics.completion_activity && <div className="mt-4"><Panel title="Completion friction" subtitle="Bounded suggestion metadata from completion/complete responses"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7"><Kpi label="Requests" value={fmt(analytics.completion_activity.requests)} icon={Activity} helper="Observed protocol requests" /><Kpi label="Matched" value={fmt(analytics.completion_activity.matched_requests)} icon={Check} helper="Explicit request/response pairs" /><Kpi label="Unmatched" value={fmt(analytics.completion_activity.unmatched_requests)} icon={AlertTriangle} helper="No correlated response" /><Kpi label="With metadata" value={fmt(analytics.completion_activity.responses_with_metadata)} icon={Info} helper="Responses classified" /><Kpi label="With suggestions" value={fmt(analytics.completion_activity.with_suggestions)} icon={Check} helper="At least one value" /><Kpi label="Empty" value={fmt(analytics.completion_activity.empty_suggestions)} icon={AlertTriangle} helper="Zero values returned" /><Kpi label="Partial" value={fmt(analytics.completion_activity.partial)} icon={Gauge} helper="Server indicated more" /></div><p className="mt-3 text-xs leading-relaxed text-faint">{analytics.completion_activity.limitation} Capability advertised: {analytics.completion_activity.capability_advertised === null ? "N/A" : analytics.completion_activity.capability_advertised ? "Yes" : "No"}.</p></Panel></div>}
            </div>
          </details>
          <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Trend by feature" subtitle="Weekly observed calls for the highest-volume tools">
              {activity.trend.length ? <CapabilityTrendChart points={activity.trend} /> : <p className="py-6 text-sm text-muted">No trend evidence is available.</p>}
            </Panel>
            <Panel title="Reliability by tool" subtitle="Errors and input-required responses are separate signals">
              <div className="max-h-64 overflow-y-auto"><table className="w-full text-left text-xs"><thead className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th className="pb-2">Tool</th><th className="pb-2">Volume</th><th className="pb-2">Error</th><th className="pb-2">Input required</th></tr></thead><tbody className="divide-y divide-line">{activity.reliability.slice(0, 12).map((item) => <tr key={item.tool_name}><td className="max-w-[150px] truncate py-2 font-mono text-ink"><button type="button" onClick={() => setSelectedToolName(item.tool_name)} className="cursor-pointer hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">{item.tool_name}</button></td><td className="py-2 text-muted">{fmt(item.calls)}</td><td className="py-2 text-muted">{item.error_rate === null ? "N/A" : percent(item.error_rate)}</td><td className="py-2 text-muted">{item.input_required_rate === null ? "N/A" : percent(item.input_required_rate)}</td></tr>)}</tbody></table></div>
            </Panel>
          </div>
          {selectedTool && <ToolDetailPanel tool={selectedTool} metadata={analytics.tools.find((tool) => tool.name === selectedTool.tool_name)} onClose={() => setSelectedToolName(null)} />}
          <p className="mt-3 text-xs leading-relaxed text-faint">{activity.limitation}</p>
        </>
      )}
      {!activity && (
        <StateNote
          title={dataMode === "my" ? "Feature activity will appear after connection" : "Feature activity is unavailable"}
          body={dataMode === "my"
            ? "Once your server reports tool activity, this view will show which features are used, how broadly they are adopted, and where errors or input requests need attention. No example or inferred activity is substituted."
            : "The current analytics response did not include feature activity. No example or inferred activity is substituted."}
          action={dataMode === "my" ? <a href="/dashboard?view=setup&data=my" className="mt-3 inline-flex cursor-pointer items-center rounded-md bg-brand-strong px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open Setup</a> : undefined}
        />
      )}
      <details className="mt-6 rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span>Detailed capability inventory <span className="ml-2 text-xs font-normal text-muted">Optional detail for product and engineering teams</span></span>
          <span className="text-xs font-medium text-brand-strong">Expand details</span>
        </summary>
        <div className="border-t border-line px-5 pb-5">
      <div className="grid gap-3 pt-5 sm:grid-cols-3">
        <Kpi
          label="Features observed"
          value={fmt(analytics.tools.length)}
          icon={LayoutGrid}
          helper="Observed tool names"
        />
        <Kpi
          label="Feature uses observed"
          value={fmt(analytics.tool_calls)}
          icon={Activity}
          helper="Observed calls"
        />
        <Kpi
          label="Advertised features not yet observed"
          value={fmt(analytics.unused_tools.length)}
          icon={Info}
          helper="Catalog comparison"
        />
      </div>
      {analytics.tool_adoption && (
        <section className="mt-4 border border-line bg-white p-4 sm:p-5" aria-label="Capability adoption breadth">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="dashboard-label text-faint">Capability breadth</p>
              <h3 className="mt-1 text-sm font-semibold text-ink">How much of the advertised surface was observed in use</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">This compares bounded catalog observations with observed tool names. It is not a user adoption or business demand score.</p>
            </div>
            <span className="text-2xl font-semibold text-ink">{analytics.tool_adoption.breadth === null ? "N/A" : percent(analytics.tool_adoption.breadth)}</span>
          </div>
          <div className={`mt-4 h-2 overflow-hidden ${analytics.tool_adoption.breadth == null ? "bg-line" : "bg-paper"}`} aria-label={analytics.tool_adoption.breadth == null ? "Capability breadth unavailable" : `Capability breadth ${percent(analytics.tool_adoption.breadth)}`}>
            {analytics.tool_adoption.breadth != null && <div className="h-full bg-brand" style={{ width: `${Math.min(100, Math.max(0, analytics.tool_adoption.breadth * 100))}%` }} />}
          </div>
          <p className="mt-2 text-[11px] text-faint">{fmt(analytics.tool_adoption.observed)} of {fmt(analytics.tool_adoption.advertised)} advertised capabilities observed · {fmt(analytics.tool_adoption.unused)} not observed</p>
        </section>
      )}
      <CatalogHistoryPanel
        versions={analytics.catalog_versions || []}
        status={analytics.catalog_version_status || "no_snapshot_rows"}
      />
      <div className="mt-6">
        <Panel
          title="Capability activity"
          subtitle="Technical names stay in the detail table; interpretations remain neutral"
        >
          <div
            className="overflow-x-auto"
            role="region"
            aria-label="Scrollable table"
          >
            <p className="mb-3 text-[11px] text-faint">
              Scroll horizontally to inspect all columns.
            </p>
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="pb-3">Capability</th>
                  <th className="pb-3">Calls</th>
                  <th className="pb-3">Errors</th>
                  <th className="pb-3">Latency</th>
                  <th className="pb-3">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analytics.tools.map((tool) => (
                  <tr key={tool.name}>
                    <td className="py-4 font-mono text-xs text-ink">
                      {tool.name}
                    </td>
                    <td className="py-4 text-muted">{fmt(tool.calls)}</td>
                    <td className="py-4 text-muted">
                      {fmt(tool.errors)} · {Math.round(tool.error_rate * 100)}%
                    </td>
                    <td className="py-4 text-muted">
                      {tool.p95_ms == null
                        ? "Not reported"
                        : "p95 " + tool.p95_ms + "ms"}
                    </td>
                    <td className="py-4">
                      {analytics.workflows[0] ? (
                        <button
                          type="button"
                          onClick={() =>
                            onViewTrace(analytics.workflows[0].session_id)
                          }
                          className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                        Open evidence
                        </button>
                      ) : (
                        <span className="text-xs text-faint">
                          Not available
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!analytics.tools.length && (
              <p className="py-8 text-sm text-muted">
                No capabilities have been observed in this period.
              </p>
            )}
          </div>
        </Panel>
      </div>
        </div>
      </details>
    </div>
  );
}

function ResourcesPromptsView({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
}) {
  const surfaces = analytics.interaction_surfaces;
  const activity = analytics.resource_prompt_activity;
  const rows = surfaces ? ([
    ["Resources", surfaces.resources],
    ["Prompts", surfaces.prompts],
  ] as const) : [];
  return (
    <div>
      <PageIntro title="Resources & prompts" description="See which information and guided-help surfaces people use." question="What do people need most?" actions={pageControls} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Information lookups" value={activity ? fmt(activity.resource_reads) : "N/A"} icon={FileText} helper={activity ? `${fmt(activity.previous_period_resource_reads)} previous period · ${fmt(activity.resource_observations)} events observed` : "Awaiting evidence"} />
        <Kpi label="Guided-help requests" value={activity ? fmt(activity.prompt_calls) : "N/A"} icon={Activity} helper={activity ? `${fmt(activity.previous_period_prompt_calls)} previous period · ${fmt(activity.prompt_observations)} events observed` : "Awaiting evidence"} />
        <Kpi label="Guided-help completed" value={activity?.prompt_completion_rate == null ? "N/A" : `${Math.round(activity.prompt_completion_rate * 100)}%`} icon={Check} helper={activity?.prompt_stall_rate == null && activity?.prompt_error_rate == null ? "Explicit outcome evidence only" : `${percent(activity?.prompt_stall_rate ?? null)} needs input · ${percent(activity?.prompt_error_rate ?? null)} error`} />
      </div>
      {!surfaces && !activity && (
        <StateNote
          title={dataMode === "my" ? "Information activity will appear after connection" : "Information activity is unavailable"}
          body={dataMode === "my"
            ? "After your server reports resource or prompt activity, this view will show what information people request and whether those interactions complete, need input, or error. No example or inferred activity is substituted."
            : "The current analytics response did not include resource or prompt activity. No example or inferred activity is substituted."}
          action={dataMode === "my" ? <a href="/dashboard?view=setup&data=my" className="mt-3 inline-flex cursor-pointer items-center rounded-md bg-brand-strong px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open Setup</a> : undefined}
        />
      )}
      {activity && <div className="mt-6"><Panel title="Interaction outcomes" subtitle="One terminal evidence state per safely linked interaction; an input request is not a completion">
        <div className="grid gap-3 sm:grid-cols-2">
          {activity.outcomes.map((outcome) => <div key={outcome.kind} className="border border-line bg-paper p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-ink" title={outcome.kind === "resource" ? "MCP resources/read" : "MCP prompts/get"}>{outcome.kind === "resource" ? "Information lookups" : "Guided help"}</p><p className="text-xs text-muted">{plural(outcome.interactions, "interaction", "interactions")}</p></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4"><div><p className="text-muted">Complete</p><p className="mt-1 font-semibold text-ink">{fmt(outcome.complete)}</p></div><div><p className="text-muted">Needs input</p><p className="mt-1 font-semibold text-ink">{fmt(outcome.stalled)}</p></div><div><p className="text-muted">Error</p><p className="mt-1 font-semibold text-ink">{fmt(outcome.errored)}</p></div><div><p className="text-muted">Unknown</p><p className="mt-1 font-semibold text-ink">{fmt(outcome.unknown)}</p></div></div><p className="mt-3 text-[11px] text-faint">{fmt(outcome.linked_retry_count)} linked retry {outcome.linked_retry_count === 1 ? "observation" : "observations"} collapsed</p></div>)}
        </div>
      </Panel></div>}
      {(surfaces || activity) && <details className="mt-6 rounded-2xl border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span>Detailed resource and prompt evidence <span className="ml-2 text-xs font-normal text-muted">Optional detail for product and engineering teams</span></span>
          <span className="text-xs font-medium text-brand-strong">Expand details</span>
        </summary>
        <div className="border-t border-line px-5 pb-5">
      <p className="pt-4 text-[11px] leading-relaxed text-muted">Method-level evidence only: TrackMCP does not expose resource contents, URIs, prompt arguments, or unique people. Linked retries are collapsed only when protocol correlation evidence exists.</p>
      {activity && <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {[["Top resources", activity.resource_breakdown, "Resource method"], ["Top prompts", activity.prompt_breakdown, "Prompt method"]].map(([title, items, label]) => (
          <Panel key={String(title)} title={String(title)} subtitle="Safe method dimensions only; raw names and inputs are never shown">
            <div className="space-y-3">{(items as Array<{ name: string; calls: number; share: number | null; completion_rate?: number | null; stall_rate?: number | null; error_rate?: number | null; unknown_rate?: number | null }>).length ? (items as Array<{ name: string; calls: number; share: number | null; completion_rate?: number | null; stall_rate?: number | null; error_rate?: number | null; unknown_rate?: number | null }>).map((item) => <div key={item.name} className="border border-line bg-paper p-3"><div className="flex items-center justify-between gap-3"><span className="text-xs font-medium text-ink">{item.name}</span><span className="text-xs text-muted">{plural(item.calls, "interaction", "interactions")}</span></div><div className={`mt-2 h-1.5 ${item.share == null ? "bg-line" : "bg-mist"}`} aria-label={item.share == null ? "Interaction share unavailable" : `Interaction share ${percent(item.share)}`}>{item.share != null && <div className="h-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, item.share * 100))}%` }} />}</div>{item.completion_rate != null && <p className="mt-2 text-[11px] text-muted">{Math.round(item.completion_rate * 100)}% complete · {percent(item.stall_rate ?? null)} needs input · {percent(item.error_rate ?? null)} error · {percent(item.unknown_rate ?? null)} unknown</p>}</div>) : <StateNote title={`No ${String(label).toLowerCase()} evidence yet`} body="No qualifying events were observed in this period." />}</div>
          </Panel>
        ))}
      </div>}
      {activity && <Panel title="Activity trend" subtitle="Weekly observed calls; a missing week is not evidence of abandonment"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{activity.trend.slice(-12).map((item) => <div key={`${item.period_start}-${item.kind}-${item.name}`} className="border border-line bg-paper p-3"><p className="text-[10px] uppercase tracking-[0.08em] text-faint">{fmtWeekLabel(item.period_start)} · {item.kind === "resource" ? "Resource" : "Prompt"}</p><p className="mt-1 text-xs text-ink">{item.name}</p><p className="mt-1 text-lg font-semibold text-ink">{fmt(item.calls)}</p></div>)}</div><details className="mt-3 rounded-lg border border-line bg-paper/50"><summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">View resource and prompt trend values as a table</summary><div className="overflow-x-auto border-t border-line"><table className="min-w-[560px] text-left text-xs"><caption className="sr-only">Weekly resource and prompt activity</caption><thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th scope="col" className="px-3 py-2 font-semibold">Period</th><th scope="col" className="px-3 py-2 font-semibold">Surface</th><th scope="col" className="px-3 py-2 font-semibold">Item</th><th scope="col" className="px-3 py-2 text-right font-semibold">Calls</th></tr></thead><tbody className="divide-y divide-line">{activity.trend.slice(-12).map((item) => <tr key={`${item.period_start}-${item.kind}-${item.name}-table`} className="bg-white/70"><th scope="row" className="px-3 py-2 font-medium text-ink">{fmtWeekLabel(item.period_start)}</th><td className="px-3 py-2 text-muted">{item.kind === "resource" ? "Resource" : "Prompt"}</td><td className="px-3 py-2 text-muted">{item.name}</td><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(item.calls)}</td></tr>)}</tbody></table></div></details><p className="mt-3 text-[11px] text-faint">{activity.limitation}</p></Panel>}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {rows.map(([label, surface]) => (
          <Panel key={label} title={label} subtitle="Method and read evidence, never content">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="border border-line bg-paper p-3"><p className="text-xs text-muted">Method events</p><p className="mt-1 text-2xl font-semibold text-ink">{fmt(surface.events)}</p><p className="mt-1 text-[11px] text-muted">{surface.methods.length ? surface.methods.join(", ") : "No methods observed in this window."}</p></div>
              <div className="border border-line bg-paper p-3"><p className="text-xs text-muted">Distinct items observed</p><p className="mt-1 text-2xl font-semibold text-ink">{fmt(surface.entity_count)}</p><p className="mt-1 text-[11px] text-muted">Privacy-safe hash count; no URI, content, or input is shown.</p></div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {[["Reads", surface.entity_analytics.read_events], ["Successful", surface.entity_analytics.successful_reads], ["Failed", surface.entity_analytics.failed_reads], ["Needs input", surface.entity_analytics.input_required_reads]].map(([metric, value]) => <div key={String(metric)} className="border border-line bg-white p-3"><p className="text-muted">{metric}</p><p className="mt-1 font-semibold text-ink">{surface.entity_analytics.status === "schema_unavailable" ? "N/A" : fmt(Number(value))}</p></div>)}
            </div>
            {surface.entity_analytics.transport_breakdown.length > 0 && <div className="mt-4 border-t border-line pt-3"><p className="text-[10px] uppercase tracking-[0.08em] text-faint">Transport coverage</p><div className="mt-2 space-y-1">{surface.entity_analytics.transport_breakdown.slice(0, 5).map((item) => <div key={item.transport} className="flex items-center justify-between gap-2 text-[11px]"><span className="text-muted">{formatTransport(item.transport)}</span><span className="text-right text-ink">{fmt(item.read_events)} reads · {fmt(item.successful_reads)} ok · {fmt(item.failed_reads)} failed</span></div>)}</div></div>}
            <p className="mt-3 text-[10px] uppercase tracking-[0.08em] text-faint">{surface.entity_analytics.status === "available" ? "Durable read projection" : surface.entity_analytics.status === "no_rows" ? "No durable reads in this window" : "Durable read schema unavailable"}</p>
          </Panel>
        ))}
      </div>
        </div>
      </details>}
      {rows.length === 0 && (surfaces || activity) && <StateNote title="No resource or prompt evidence yet" body="This workspace has not reported resource or prompt methods in the selected period. That is an evidence state, not proof that the server has no resources or prompts." />}
    </div>
  );
}

function CatalogHistoryPanel({
  versions,
  status,
}: {
  versions: NonNullable<Analytics["catalog_versions"]>;
  status: string;
}) {
  const rows = versions.slice(0, 5);
  return (
    <div className="mt-6">
      <Panel
        title="Catalog history"
        subtitle="Hash-only snapshots show when the advertised capability surface changed. Names and URIs are never returned here."
      >
        {status === "schema_unavailable" ? (
          <StateNote
            title="Catalog history is unavailable"
            body="The workspace-scoped snapshot schema is not available to this request. Current observed capability activity remains separate and is not presented as historical catalog evidence."
          />
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
                <tr>
                  <th className="pb-3">Observed</th>
                  <th className="pb-3">Kind</th>
                  <th className="pb-3">Items</th>
                  <th className="pb-3">Change evidence</th>
                  <th className="pb-3">Completeness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((version, index) => {
                  const diffStatus = typeof version.diff.status === "string" ? version.diff.status : "not comparable";
                  const added = typeof version.diff.added_name_count === "number" ? version.diff.added_name_count : null;
                  const removed = typeof version.diff.removed_name_count === "number" ? version.diff.removed_name_count : null;
                  return (
                    <tr key={`${version.id || version.snapshot_hash || version.discovered_at || "snapshot"}-${index}`}>
                      <td className="py-3 text-xs text-muted">{version.discovered_at ? new Date(version.discovered_at).toLocaleDateString() : "Unavailable"}</td>
                      <td className="py-3 text-xs text-muted">{version.catalog_kind || "Unknown"}</td>
                      <td className="py-3 text-xs text-muted">{version.item_count == null ? "N/A" : fmt(version.item_count)}</td>
                      <td className="py-3 text-xs text-muted">{diffStatus === "computed" ? `+${added ?? 0} / −${removed ?? 0}` : diffStatus}</td>
                      <td className="py-3 text-xs text-muted">{version.truncated ? "Truncated" : version.complete ? "Complete" : "Partial"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-[11px] text-faint">Comparison uses bounded SHA-256 hashes. A partial or truncated scan is not evidence that an item was removed.</p>
          </div>
        ) : (
          <StateNote
            title="No historical snapshots yet"
            body="The worker has not written a workspace catalog snapshot in this period. Current capability activity is still shown separately above."
          />
        )}
      </Panel>
    </div>
  );
}

function QualityView({
  analytics,
  data,
  dataMode,
  hasMyData,
  pageControls,
  onViewTrace,
  onRefresh,
}: {
  analytics: Analytics;
  data: ToolQualityResponse | null;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
  onRefresh: () => void;
}) {
  if (!data)
    return (
      <div>
        <PageIntro
          title="Did it work"
          description="Review observed capability quality without turning insufficient data into a failure."
          question="What completed, what returned an error, and what is still unobserved?"
          actions={pageControls}
        />
        <LiveDataState
          message={dataMode === "my" ? "Quality data could not be loaded" : "Example quality data could not be loaded"}
          onRetry={onRefresh}
          permission={false}
          description={dataMode === "my"
            ? "Your workspace quality response could not be shown for this request. Try again or narrow the selected period."
            : "The illustrative quality response could not be shown for this request. Try again; no live workspace data was substituted."}
        />
      </div>
    );
  return (
    <div>
      <PageIntro
          title="Did it work"
        description="Review observed capability quality without turning insufficient data into a failure."
        question="What completed, what returned an error, and what is still unobserved?"
        actions={pageControls}
      />
      <OutcomeEvidencePanel analytics={analytics} />
      <Panel
        title="Feature reliability"
        subtitle={
          fmt(data.source_event_count) +
          " observed source events · selected period" +
          (data.truncated ? " · bounded result" : "") +
          " · rates appear once a feature has 30 calls and 20 terminal workflows"
        }
      >
        <div
          className="overflow-x-auto"
          role="region"
          aria-label="Scrollable table"
        >
          <p className="mb-3 text-[11px] text-faint">
            Scroll horizontally to inspect all columns.
          </p>
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              <tr>
                <th className="pb-3">Feature</th>
                <th className="pb-3">Share of activity</th>
                <th className="pb-3">Error rate</th>
                <th className="pb-3">Retry rate</th>
                <th className="pb-3">Explicit success</th>
                <th className="pb-3">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.tools.map((tool) => (
                <tr key={tool.name}>
                  <td className="py-4 text-xs text-ink" title={tool.name}>
                    <span className="font-medium">{humanizeCapability(tool.name)}</span>
                    <span className="mt-1 block font-mono text-[10px] text-faint">
                      {tool.name}
                    </span>
                    <span className="mt-1 block font-sans text-[10px] text-faint">
                      {plural(tool.observed.call_count, "call", "calls")} ·{" "}
                      {plural(tool.observed.session_count, "observed session", "observed sessions")}
                    </span>
                    {tool.insufficient_data.length > 0 && (
                      <span className="mt-2 block max-w-[260px] font-sans text-[10px] leading-relaxed text-amber-700">
                        {insufficientReasons(tool.insufficient_data)}
                      </span>
                    )}
                  </td>
                  <td className="py-4 text-muted">
                    {metricValue(tool.metrics.tool_call_share)}
                  </td>
                  <td className="py-4 text-muted">
                    {metricValue(tool.metrics.error_rate)}
                  </td>
                  <td className="py-4 text-muted">
                    {metricValue(tool.metrics.retry_rate)}
                  </td>
                  <td className="py-4 text-muted">
                    {tool.completion_association.insufficient_data.length
                      ? "Insufficient data · " +
                        insufficientReasons(
                          tool.completion_association.insufficient_data,
                        )
                      : metricValue(
                          tool.completion_association.completion_rate,
                        )}
                  </td>
                  <td className="py-4">
                    {!tool.trace_session_ids.length && dataMode !== "example" ? (
                      <span className="text-xs text-faint">
                        Not available
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onViewTrace(tool.trace_session_ids[0])}
                        className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        {dataMode === "example" ? "View sample trace" : "Open evidence"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.truncated && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-amber-700">
              <FileWarning size={13} />
              Showing a bounded result. Some events may be omitted because the
              source scan is capped. Narrow the time range or scope to inspect
              more precisely.
            </p>
          )}
          {!data.tools.length && (
            <p className="py-8 text-sm text-muted">
              No quality observations in this period.
            </p>
          )}
        </div>
      </Panel>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StateNote
          title="Minimum volume"
          body={
            "Tool calls need at least " +
            TOOL_QUALITY_MIN_TOOL_CALLS +
            " observed calls before call-level metrics are trusted."
          }
        />
        <StateNote
          title="Explicit outcomes"
          body={
            "Workflow associations need at least " +
            TOOL_QUALITY_MIN_WORKFLOW_TERMINALS +
            " terminal outcomes before completion is shown."
          }
        />
        <StateNote
          title="Neutral interpretation"
          body="An association is an investigation signal, not evidence of cause or product health."
        />
      </div>
    </div>
  );
}

function OutcomeEvidencePanel({ analytics }: { analytics: Analytics }) {
  const totals = analytics.outcomes.reduce(
    (summary, outcome) => ({
      started: summary.started + outcome.started,
      completed: summary.completed + outcome.completed,
      failed: summary.failed + outcome.failed,
    }),
    { started: 0, completed: 0, failed: 0 },
  );
  const activity = analytics.outcome_activity;
  const hasWorkflowTerminalEvidence = activity?.completion_rate != null;
  return (
    <Panel
      title="Did the calls complete?"
      subtitle="Observed call outcomes, with the explicit workflow signals your server reports alongside them."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi
          label="Completion rate, reported final states"
          value={hasWorkflowTerminalEvidence ? percent(activity.completion_rate) : "N/A"}
          icon={Check}
          helper={hasWorkflowTerminalEvidence
            ? `${fmt(totals.completed)} of ${fmt(totals.completed + totals.failed)} calls that reported a final state${totals.started === 0 ? " · no workflow starts reported" : ` · ${plural(totals.started, "workflow start", "workflow starts")} reported`}`
            : "No reported final states yet"}
        />
        <Kpi label="Workflow starts" value={fmt(totals.started)} icon={Route} helper="Explicit workflow events only" />
        <Kpi label="Workflow failures" value={fmt(totals.failed)} icon={AlertTriangle} helper="Explicit workflow events only" />
      </div>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer text-[11px] font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          How these numbers are calculated
        </summary>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          The rate counts observed call outcomes that carry an explicit final
          state. Workflow starts and failures count only explicit workflow events
          your server emits, so they can be zero while calls are completing.
          Session activity alone does not count as success, and unknown or
          unobservable work is not silently classified as a failure.
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-faint">
          Evidence source: {analytics.completion_source === "workflow_events" ? "explicit workflow events" : analytics.completion_source === "session_heuristic" ? "session-derived activity (not used for the completion KPI)" : "no explicit outcome events"}.
        </p>
      </details>
      {!activity && totals.started === 0 && (
        <StateNote
          title="Outcome evidence will appear after connection"
          body="TrackMCP can show completion only when your server reports an explicit workflow start and final state. Tool activity alone is not treated as success, and no outcome is inferred from missing events."
        />
      )}
      {activity && <div className="mt-5 border-t border-line pt-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Completed" value={fmt(activity.completed)} icon={Check} helper="Server-reported completion" />
          <Kpi label="Failed" value={fmt(activity.failed)} icon={AlertTriangle} helper="Server-reported failure" />
          <Kpi label="Pending" value={fmt(activity.pending)} icon={Info} helper="Explicitly still in progress" />
          <Kpi label="Unknown" value={fmt(activity.unknown + activity.not_observable)} icon={Info} helper="Not silently classified" />
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{activity.trend.slice(-8).map((item) => <div key={item.period_start} className="border border-line bg-paper p-3"><p className="text-[10px] uppercase tracking-[0.08em] text-faint">{fmtWeekLabel(item.period_start)}</p><p className="mt-1 text-xs text-ink">{fmt(item.completed)} complete · {fmt(item.failed)} failed</p><p className="mt-1 text-[11px] text-muted">{fmt(item.pending)} pending · {fmt(item.unknown)} unknown</p></div>)}</div>
        <details className="mt-3 rounded-lg border border-line bg-paper/50">
          <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            View outcome trend values as a table
          </summary>
          <div className="overflow-x-auto border-t border-line">
            <table className="min-w-[560px] text-left text-xs">
              <caption className="sr-only">Explicit outcome states by period</caption>
              <thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint">
                <tr><th scope="col" className="px-3 py-2 font-semibold">Period</th><th scope="col" className="px-3 py-2 text-right font-semibold">Completed</th><th scope="col" className="px-3 py-2 text-right font-semibold">Failed</th><th scope="col" className="px-3 py-2 text-right font-semibold">Pending</th><th scope="col" className="px-3 py-2 text-right font-semibold">Unknown</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {activity.trend.slice(-8).map((item) => <tr key={item.period_start} className="bg-white/70"><th scope="row" className="px-3 py-2 font-medium text-ink">{fmtWeekLabel(item.period_start)}</th><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(item.completed)}</td><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(item.failed)}</td><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(item.pending)}</td><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(item.unknown)}</td></tr>)}
              </tbody>
            </table>
          </div>
        </details>
        <div className="mt-4 border border-line bg-paper p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">Latest explicit task states</p><div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-7">{[["Working", activity.task_states.working], ["Needs input", activity.task_states.input_required], ["Completed", activity.task_states.completed], ["Failed", activity.task_states.failed], ["Cancelled", activity.task_states.cancelled], ["Expired", activity.task_states.expired], ["Unknown", activity.task_states.unknown]].map(([label, value]) => <div key={String(label)}><p className="text-muted">{label}</p><p className="mt-1 font-semibold text-ink">{fmt(Number(value))}</p></div>)}</div><p className="mt-2 text-[11px] text-faint">Latest state per opaque task handle; task identifiers are never shown.</p></div>
        <p className="mt-3 text-[11px] leading-relaxed text-faint">{activity.limitation}</p>
      </div>}
    </Panel>
  );
}

function IssuesView({
  analytics,
  toolQuality,
  dataMode,
  hasMyData,
  incidents,
  alertLoadState,
  alertError,
  actionQueue,
  actionQueueLoadState,
  actionQueueError,
  actionQueueMutation,
  onActionQueueMutation,
  onViewChange,
  onViewIncidentEvidence,
  onRefresh,
}: {
  analytics: Analytics;
  toolQuality: ToolQualityResponse | null;
  dataMode: DataMode;
  hasMyData: boolean;
  incidents: AlertIncident[];
  alertLoadState: AlertLoadState;
  alertError: string;
  actionQueue: ActionQueueItem[];
  actionQueueLoadState: ActionQueueLoadState;
  actionQueueError: string;
  actionQueueMutation: string | null;
  onActionQueueMutation: (id: string, action: "acknowledge" | "snooze" | "resolve") => Promise<void>;
  onViewChange: (view: View) => void;
  onViewIncidentEvidence: (incidentId: string) => void;
  onRefresh: () => void;
}) {
  const [showAllIncidents, setShowAllIncidents] = useState(false);
  const insufficient = toolQuality
    ? toolQuality.tools.filter((tool) => tool.insufficient_data.length)
    : [];
  const syntheticIncidents = incidents.filter(isSyntheticCanaryIncident);
  const orderedIncidents = [...incidents].sort((left, right) => {
    const stateRank = (state: AlertIncident["state"]) =>
      state === "firing"
        ? 0
        : state === "pending"
          ? 1
          : state === "resolved"
            ? 2
            : state === "suppressed"
              ? 3
              : state === "invalid_configuration"
                ? 4
                : 5;
    const evidenceRank = (incident: AlertIncident) =>
      incident.data_status === "sufficient" && incident.severity === "critical" ? 0
        : incident.data_status === "sufficient" ? 1
          : 2;
    return stateRank(left.state) - stateRank(right.state)
      || evidenceRank(left) - evidenceRank(right)
      || Date.parse(right.last_seen_at) - Date.parse(left.last_seen_at);
  });
  const visibleIncidents = showAllIncidents ? orderedIncidents : orderedIncidents.slice(0, 5);
  const hiddenIncidentCount = Math.max(0, orderedIncidents.length - visibleIncidents.length);
  return (
    <div>
      <PageIntro
        title="What's broken"
        description="Review what deserves attention next, ordered by evidence strength and affected volume."
        question="What should the team investigate next, and how strong is the evidence?"
      />
      {analytics.issue_activity && <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Actionable signals" value={fmt(analytics.issue_activity.actionable_signals)} icon={AlertTriangle} helper="Bounded rules with evidence" />
        <Kpi label="Strong evidence" value={fmt(analytics.issue_activity.high_confidence_signals)} icon={ShieldCheck} helper="Evidence strength, not certainty" />
        <Kpi label="Affected volume" value={analytics.issue_activity.affected_volume == null ? "N/A" : fmt(analytics.issue_activity.affected_volume)} icon={Users} helper="May overlap across signals" />
        <Kpi label="Suggested actions" value={fmt(analytics.issue_activity.suggested_actions)} icon={ArrowRight} helper="Investigation next steps" />
      </div>}
      <Panel
        title="Regression incidents"
        subtitle={
          dataMode === "example"
            ? "Illustrative alert lifecycle examples with bounded evidence"
            : "Workspace-scoped alert results with bounded evidence"
        }
      >
        {dataMode === "my" && syntheticIncidents.length > 0 && (
          <div className="mb-3 border border-brand/20 bg-brand-soft/70 p-3 text-xs leading-relaxed text-brand-strong">
            {syntheticIncidents.length} synthetic canary incident{syntheticIncidents.length === 1 ? " is" : "s are"} retained as test evidence. These rows are not customer failures or pilot health claims.
          </div>
        )}
        {dataMode === "example" && (
          <div className="mb-3 border border-brand/20 bg-brand-soft/60 p-3 text-xs leading-relaxed text-brand-strong">
            These are illustrative examples so you can understand how firing,
            resolved, insufficient-data, and suppressed incidents appear. They
            are not alert history from your workspace.
          </div>
        )}
        {alertLoadState === "idle" || alertLoadState === "loading" ? (
          <div className="flex items-center gap-2 border border-line bg-paper p-4 text-sm text-muted" role="status">
            <RefreshCw size={15} className="animate-spin" />
            Loading regression incidents…
          </div>
        ) : alertLoadState === "unauthorized" ? (
          <div className="border border-line bg-paper p-4 text-sm text-muted" role="status">
            You do not have permission to view regression incidents for this
            workspace.
          </div>
        ) : alertLoadState === "error" ? (
          <div className="flex flex-wrap items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            <AlertTriangle size={16} />
            <span className="min-w-0 flex-1">{alertError || "Regression incidents could not be loaded."}</span>
            <button
              type="button"
              onClick={onRefresh}
              className="cursor-pointer font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              Retry
            </button>
          </div>
        ) : alertLoadState === "ready" && !orderedIncidents.length ? (
          <StateNote
            title="No confirmed incidents in this period"
            body="No regression incidents were returned for this workspace. This is not proof that everything is healthy; review Overview and Evidence for the broader activity context."
          />
        ) : (
          <div className="space-y-3">
            {orderedIncidents.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-paper px-3 py-2.5 text-xs text-muted">
                <span>Showing the strongest {visibleIncidents.length} of {orderedIncidents.length} incident signals first.</span>
                {orderedIncidents.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllIncidents((value) => !value)}
                    className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {showAllIncidents ? "Show fewer" : `Show all ${orderedIncidents.length}`}
                  </button>
                )}
              </div>
            )}
            {visibleIncidents.map((incident) => (
              <IncidentCard
                key={incident.id}
                incident={incident}
                onViewEvidence={() =>
                  dataMode === "example"
                    ? onViewChange("evidence")
                    : onViewIncidentEvidence(incident.id)
                }
                example={dataMode === "example"}
              />
            ))}
            {!showAllIncidents && hiddenIncidentCount > 0 && (
              <p className="text-[11px] leading-relaxed text-faint">{hiddenIncidentCount} lower-priority or insufficient-data incident signals are collapsed until requested.</p>
            )}
          </div>
        )}
      </Panel>
      {analytics.issue_activity && <p className="mt-4 text-[11px] leading-relaxed text-faint">{analytics.issue_activity.limitation}</p>}
      <Panel
        title="Needs attention"
        subtitle="Observed patterns and confirmed incidents are shown separately"
      >
        <div className="space-y-3">
          {analytics.insights.map((insight) => (
            <div
              key={insight.title}
              className="border border-amber-200 bg-amber-50/70 p-4"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-800">
                Observed signal
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {insight.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {insight.detail}
              </p>
              <InsightEvidence insight={insight} />
              {insight.suggested_action && <p className="mt-2 text-[11px] leading-relaxed text-muted"><strong>Suggested next step:</strong> {insight.suggested_action}</p>}
            </div>
          ))}
          {insufficient.map((tool) => (
            <div
              key={"insufficient-" + tool.name}
              className="border border-line bg-paper p-4"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">
                Insufficient evidence
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{tool.name}</p>
              <p className="mt-1 text-xs text-muted">
                Specific reason: {insufficientReasons(tool.insufficient_data)}.
                This is not a confirmed failure.
              </p>
            </div>
          ))}
          {!analytics.insights.length && !insufficient.length && (
            <div className="border border-line bg-paper p-4">
              <p className="text-sm font-semibold text-ink">
                {analytics.total_events === 0
                  ? "Insufficient data to identify an issue"
                  : "No actionable signals yet."}
              </p>
              <p className="mt-1 text-xs text-muted">
                No confirmed issue can be ranked from the current API response.
              </p>
            </div>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton
            label="Open evidence"
            icon={Search}
            onClick={() => onViewChange("evidence")}
          />
          <ActionButton
            label="Review Quality"
            icon={Gauge}
            onClick={() => onViewChange("quality")}
          />
        </div>
      </Panel>
      <Panel
        title="Action queue"
        subtitle="Bounded investigation signals generated from server-observed evidence"
      >
        {actionQueueLoadState === "loading" ? (
          <div className="flex items-center gap-2 border border-line bg-paper p-4 text-sm text-muted" role="status">
            <RefreshCw size={15} className="animate-spin" /> Loading action queue…
          </div>
        ) : actionQueueLoadState === "unauthorized" ? (
          <div className="border border-line bg-paper p-4 text-sm text-muted" role="status">
            Sign in with a workspace account to review action-queue signals.
          </div>
        ) : actionQueueLoadState === "error" ? (
          <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            {actionQueueError || "Action queue could not be loaded."}
          </div>
        ) : !actionQueue.length ? (
          <div className="border border-line bg-paper p-4 text-sm text-muted">
            No open action-queue signals were returned for this workspace.
          </div>
        ) : (
          <div className="space-y-3">
            {actionQueue.map((item) => (
              <div key={item.id} className="border border-line bg-paper p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs text-muted">A recommended investigation based on observed activity.</p>
                  </div>
                  <span className="dashboard-label text-faint">{item.severity}</span>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  This is an investigation signal, not a diagnosis or proof of cause.
                </p>
                <details className="mt-3 border-t border-line pt-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    Show technical rule details
                  </summary>
                  <p className="mt-2 text-[11px] text-muted">Rule: {item.rule_key}</p>
                </details>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(["acknowledge", "snooze", "resolve"] as const).map((action) => (
                    <button
                      key={action}
                      type="button"
                      disabled={actionQueueMutation === item.id}
                      onClick={() => onActionQueueMutation(item.id, action)}
                      className="cursor-pointer border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      {action === "acknowledge" ? "Acknowledge" : action === "snooze" ? "Snooze 24h" : "Resolve"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function IncidentCard({
  incident,
  onViewEvidence,
  example = false,
}: {
  incident: AlertIncident;
  onViewEvidence: () => void;
  example?: boolean;
}) {
  const isInsufficient =
    incident.state === "insufficient_data" ||
    incident.data_status !== "sufficient";
  const stateTone =
    incident.state === "firing"
      ? "border-amber-200 bg-amber-50/60"
      : incident.state === "resolved"
        ? "border-line bg-paper"
        : "border-line bg-white";
  return (
    <article className={`border p-4 ${stateTone}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              {incidentStateLabel(incident.state)}
            </span>
            {incident.severity && (
              <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                {incident.severity}
              </span>
            )}
            {isInsufficient && (
              <span className="text-[10px] font-semibold text-amber-800">
                Not a confirmed failure
              </span>
            )}
            {isSyntheticCanaryIncident(incident) && (
              <span className="text-[10px] font-semibold text-brand-strong">Synthetic canary evidence</span>
            )}
          </div>
          <h3 className="mt-2 text-sm font-semibold text-ink">
            {metricLabel(incident.metric)}
          </h3>
        </div>
        <button
          type="button"
          onClick={onViewEvidence}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {example ? "View sample evidence" : "Open evidence"} <ChevronRight size={13} />
        </button>
      </div>
      <details className="mt-3 border-t border-line/80 pt-3">
        <summary className="cursor-pointer text-xs font-semibold text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          Show incident detail <span className="ml-1 font-normal text-faint">· {incidentVolumeLabel(incident)}</span>
        </summary>
        <div className="mt-3 grid gap-3 text-xs text-muted sm:grid-cols-2 lg:grid-cols-3">
        <p>
          <span className="font-semibold text-ink">Scope:</span>{" "}
          {incident.scope.tool_name || "All capabilities"}
          {incident.scope.environment
            ? ` · ${incident.scope.environment}`
            : " · all environments"}
        </p>
        <p>
          <span className="font-semibold text-ink">Affected volume:</span>{" "}
          {incidentVolumeLabel(incident)}
        </p>
        <p>
          <span className="font-semibold text-ink">Threshold:</span>{" "}
          {thresholdLabel(incident.threshold)}
        </p>
        <p>
          <span className="font-semibold text-ink">Baseline:</span>{" "}
          {summaryLabel(incident.baseline, incident.metric)}
        </p>
        <p>
          <span className="font-semibold text-ink">Comparison:</span>{" "}
          {summaryLabel(incident.comparison, incident.metric)}
        </p>
        <p>
          <span className="font-semibold text-ink">Last seen:</span>{" "}
          {incidentDateLabel(incident.last_seen_at)}
          {incident.recovery?.recovered_at
            ? ` · recovered ${incidentDateLabel(incident.recovery.recovered_at)}`
            : incident.resolved_at
              ? ` · resolved ${incidentDateLabel(incident.resolved_at)}`
              : ""}
        </p>
        </div>
        <div className="mt-3 border-t border-line/80 pt-3 text-[11px] text-muted">
        <p>
          <span className="font-semibold text-ink">Evidence basis:</span>{" "}
          {incident.data_status === "sufficient"
            ? "Regression policy evaluation"
            : `Data status: ${incident.data_status.replaceAll("_", " ")}`}
          {incident.reasons.length
            ? ` · ${incident.reasons.slice(0, 3).join(", ").replaceAll("_", " ")}`
            : ""}
        </p>
        <p className="mt-1">
          <span className="font-semibold text-ink">Notification status:</span>{" "}
          {incident.state === "invalid_configuration"
            ? "Configuration invalid; delivery was not confirmed."
            : incident.last_delivered_at
              ? `Delivered ${incidentDateLabel(incident.last_delivered_at)}.`
              : "Not included in this response."}
        </p>
        </div>
      </details>
    </article>
  );
}

function isSyntheticCanaryIncident(incident: AlertIncident): boolean {
  return incident.evidence_kind === "synthetic"
    || incident.scope.environment === "canary"
    || incident.identity.split("|").some((segment) => segment === "p1-05-canary-probe");
}

function ClientsView({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
}) {
  const people = analytics.who_is_using_it;
  const periodDelta = people && people.previous_period_active_accounts > 0
    ? (people.active_accounts - people.previous_period_active_accounts) / people.previous_period_active_accounts
    : null;
  const periodComparison = periodDelta === null
    ? "No comparable prior-period activity"
    : `${periodDelta > 0 ? "↑" : periodDelta < 0 ? "↓" : "→"} ${Math.abs(Math.round(periodDelta * 100))}% vs. prior period`;
  return (
    <div>
      <PageIntro
        title="Who's using it"
        description="See which assistants and privacy-safe account groups reached your server. This is not a count of people or customers."
        question="Which account groups and assistants are showing up, and is activity growing?"
        actions={pageControls}
      />
      {people ? (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              label="Active account groups"
              value={fmt(people.active_accounts)}
              icon={Users}
              helper={`${periodComparison} · ${analytics.range_days}-day window`}
            />
            <Kpi
              label="New this period"
              value={people.new_accounts === null ? "N/A" : fmt(people.new_accounts)}
              icon={Sparkles}
              helper="First observed here; not signup"
            />
            <Kpi
              label="Returning this period"
              value={people.returning_accounts === null ? "N/A" : fmt(people.returning_accounts)}
              icon={RotateCcw}
              helper="Observed before; not a retention claim"
            />
            <Kpi
              label="Prior-period active"
              value={fmt(people.previous_period_active_accounts)}
              icon={TrendingUp}
              helper="Same-length comparison window"
            />
          </div>
          <div className="mb-6 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            <Panel title="Growth over time" subtitle="Distinct privacy-safe account groups observed each week">
              {people.growth.length ? (
                <AccountGrowthChart points={people.growth} />
              ) : (
                <p className="py-6 text-sm text-muted">{(people.active_accounts ?? 0) > 0 ? "Account groups were observed, but there is not enough weekly history yet to chart growth." : "No account activity was observed in this period."}</p>
              )}
              <p className="mt-4 text-xs leading-relaxed text-faint">This is account-group activity, not a count of people. Groups are only counted when the server supplied a verified identity signal.</p>
            </Panel>
            <Panel title="Which assistants are showing up" subtitle="Optional application metadata reported by the connected client">
              <div className="flex min-h-[320px] max-h-[320px] flex-col">
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2" aria-label="Assistants showing up">
                  {people.client_breakdown.map((client, clientIndex) => (
                    <div key={`${client.identity_source}-${client.name || "unknown"}-${clientIndex}`} className="text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-ink">{client.identity_source === "unrecognized" || !client.name.trim() ? "Unrecognized assistant" : client.name}</span>
                        <span className="shrink-0 text-muted">{client.share === null ? "N/A" : percent(client.share)} · {plural(client.calls, "call", "calls")}</span>
                      </div>
                      <div className={`mt-1.5 h-2 overflow-hidden rounded-full ${client.share == null ? "bg-line" : "bg-paper"}`} aria-label={client.share == null ? "Assistant share unavailable" : `Assistant share ${percent(client.share)}`}>
                        {client.share != null && <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, client.share * 100))}%` }} />}
                      </div>
                    </div>
                  ))}
                  {!people.client_breakdown.length && <p className="py-4 text-sm text-muted">No client metadata was observed.</p>}
                </div>
                <p className="mt-4 border border-brand/20 bg-brand-soft/30 px-3 py-2.5 text-xs leading-relaxed text-body">Assistant names come from the connected client and may be missing or unrecognized. Unknown activity stays visible instead of being silently reassigned.</p>
              </div>
            </Panel>
          </div>
          <Panel title="Most active account groups" subtitle="Ranked privacy-safe activity; names are intentionally not exposed">
            {people.top_accounts.length ? (
              <table className="w-full text-left text-sm" aria-label="Most active privacy-safe account groups">
                <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint"><tr><th className="pb-3">Rank</th><th className="pb-3">Observed activity</th><th className="pb-3">Active days</th><th className="pb-3">Group type</th></tr></thead>
                <tbody className="divide-y divide-line">{people.top_accounts.map((account) => <tr key={account.rank}><td className="py-3 font-medium text-ink">#{account.rank}</td><td className="py-3 text-muted">{plural(account.activity_count, "observed event", "observed events")}</td><td className="py-3 text-muted">{fmt(account.active_days)}</td><td className="py-3 text-muted">Privacy-safe account group</td></tr>)}</tbody>
              </table>
            ) : <p className="py-6 text-sm text-muted">No privacy-safe account groups were observed in this period.</p>}
            <p className="mt-4 text-xs leading-relaxed text-faint">MCP does not define customer accounts. These groups come from an optional account-grouping rule configured by your team; raw identity values never leave the server.</p>
          </Panel>
          {people.classification_status === "insufficient_data" && <p className="mt-3 text-xs text-warning">New versus returning account counts are unavailable because the bounded history scan was incomplete.</p>}
        </>
      ) : (
        <StateNote
          title={dataMode === "my" ? "Account activity will appear after connection" : "Account activity is unavailable"}
          body={dataMode === "my"
            ? "Once your server sends activity with a verified account-group signal, this view will show repeat activity, assistant mix, and growth. No example or inferred account data is substituted."
            : "The current analytics response did not include the privacy-safe account read model. Client activity and server evidence remain separate; no example or inferred account data is substituted."}
          action={dataMode === "my" ? <a href="/dashboard?view=setup&data=my" className="mt-3 inline-flex cursor-pointer items-center rounded-md bg-brand-strong px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open Setup</a> : undefined}
        />
      )}
    </div>
  );
}

function AccountGrowthChart({ points }: { points: NonNullable<Analytics["who_is_using_it"]>["growth"] }) {
  const shown = points.slice(-14);
  const width = 560;
  const height = 184;
  const padding = 22;
  const max = Math.max(1, ...shown.map((point) => point.active_accounts));
  const x = (index: number) => shown.length <= 1 ? width / 2 : padding + (index * (width - padding * 2)) / (shown.length - 1);
  const y = (value: number) => height - padding - ((value / max) * (height - padding * 2));
  const path = shown.map((point, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(point.active_accounts)}`).join(" ");
  const latest = shown.at(-1);
  return <div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Weekly active account growth. Latest: ${latest?.active_accounts ?? 0} accounts.`} className="h-48 w-full overflow-visible" preserveAspectRatio="none">
      <line x1={padding} x2={width - padding} y1={height - padding} y2={height - padding} stroke="currentColor" className="text-line" />
      <path d={path} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" className="dashboard-chart-blue" />
      {shown.map((point, index) => <circle key={point.period_start} cx={x(index)} cy={y(point.active_accounts)} r="4" fill="currentColor" className="dashboard-chart-blue" />)}
    </svg>
    <div className="mt-2 flex justify-between gap-3 text-[10px] text-faint">
      <span>{shown[0] ? fmtWeekLabel(shown[0].period_start) : ""}</span>
      <span>{latest ? fmtWeekLabel(latest.period_start) : ""}</span>
    </div>
    <details className="mt-3 rounded-lg border border-line bg-paper/50">
      <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        View weekly account values as a table
      </summary>
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[320px] text-left text-xs">
          <caption className="sr-only">Weekly privacy-safe active account-group counts</caption>
          <thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint">
            <tr><th scope="col" className="px-3 py-2 font-semibold">Week</th><th scope="col" className="px-3 py-2 text-right font-semibold">Active account groups</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((point) => <tr key={point.period_start} className="bg-white/70"><th scope="row" className="px-3 py-2 font-medium text-ink">{fmtWeekLabel(point.period_start)}</th><td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(point.active_accounts)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </details>
  </div>;
}

function CapabilityTrendChart({ points }: { points: NonNullable<Analytics["capability_activity"]>["trend"] }) {
  const periods = [...new Set(points.map((point) => point.period_start))].slice(-12);
  const names = [...new Set(points.map((point) => point.tool_name))];
  const colors = ["dashboard-chart-blue", "dashboard-chart-violet", "dashboard-chart-teal", "dashboard-chart-amber", "dashboard-chart-coral", "dashboard-chart-slate", "dashboard-chart-green"];
  const byPeriod = new Map(periods.map((period) => [period, points.filter((point) => point.period_start === period)]));
  const max = Math.max(1, ...periods.map((period) => (byPeriod.get(period) || []).reduce((sum, point) => sum + point.calls, 0)));
  return <div>
    <div className="flex h-48 items-end gap-2" role="img" aria-label="Weekly tool-call volume, stacked by feature.">
      {periods.map((period) => <div key={period} className="flex h-full min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-sm bg-paper" title={period}>
        {(byPeriod.get(period) || []).map((point) => <div key={point.tool_name} className={colors[Math.max(0, names.indexOf(point.tool_name)) % colors.length]} style={{ height: `${(point.calls / max) * 100}%` }} title={`${point.tool_name}: ${point.calls} calls`} />)}
      </div>)}
    </div>
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-faint">{names.map((name, index) => <span key={name} className="inline-flex items-center gap-1"><i className={`h-2 w-2 rounded-full ${colors[index % colors.length]}`} />{name}</span>)}</div>
    <details className="mt-3 rounded-lg border border-line bg-paper/50">
      <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        View feature trend values as a table
      </summary>
      <div className="overflow-x-auto border-t border-line">
        <table className="min-w-[620px] text-left text-xs">
          <caption className="sr-only">Weekly observed calls by feature</caption>
          <thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Week</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Total calls</th>
              {names.map((name) => <th scope="col" key={name} className="px-3 py-2 text-right font-semibold">{name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {periods.map((period) => {
              const rows = byPeriod.get(period) || [];
              const total = rows.reduce((sum, point) => sum + point.calls, 0);
              const values = new Map(rows.map((point) => [point.tool_name, point.calls]));
              return <tr key={period} className="bg-white/70">
                <th scope="row" className="px-3 py-2 font-medium text-ink">{period}</th>
                <td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(total)}</td>
                {names.map((name) => <td key={name} className="px-3 py-2 text-right tabular-nums text-muted">{fmt(values.get(name) || 0)}</td>)}
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </details>
  </div>;
}

function ToolDetailPanel({ tool, metadata, onClose }: { tool: NonNullable<Analytics["capability_activity"]>["tool_details"][number]; metadata: Analytics["tools"][number] | undefined; onClose: () => void }) {
  const maxAccounts = Math.max(1, ...tool.top_accounts.map((account) => account.calls));
  return <section className="mt-4 border border-brand/30 bg-brand-soft/20 p-4 sm:p-5" aria-label={`${tool.tool_name} tool detail`}>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="dashboard-label text-faint">Tool detail</p><h3 className="mt-1 font-mono text-base font-semibold text-ink">{tool.tool_name}</h3>{metadata?.description && <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted">{metadata.description}</p>}</div><button type="button" onClick={onClose} className="cursor-pointer rounded-md border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Close</button></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-3"><Kpi label="Volume" value={fmt(tool.calls)} icon={Activity} helper="Observed calls" /><Kpi label="Error rate" value={tool.error_rate === null ? "N/A" : percent(tool.error_rate)} icon={AlertTriangle} helper="Explicit errors only" /><Kpi label="p95 latency" value={tool.p95_ms === null ? "N/A" : `${tool.p95_ms}ms`} icon={Gauge} helper="Reported duration samples" /></div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2"><div><p className="text-sm font-semibold text-ink">Top account-group activity</p><p className="mt-1 text-xs text-muted">Ranks and counts are shown; raw resolver keys and customer names never leave the server.</p><div className="mt-3 space-y-2">{tool.top_accounts.map((account) => <div key={account.rank}><div className="flex justify-between text-xs"><span className="text-ink">Account group #{account.rank}</span><span className="text-muted">{plural(account.calls, "call", "calls")}</span></div><div className="mt-1 h-2 bg-white"><div className="h-full bg-brand" style={{ width: `${(account.calls / maxAccounts) * 100}%` }} /></div></div>)}{!tool.top_accounts.length && <p className="py-3 text-sm text-muted">No account-group activity is available for this tool.</p>}</div></div><div><p className="text-sm font-semibold text-ink">Error and volume trend</p><div className="mt-3 space-y-2">{tool.trend.map((point) => <div key={point.period_start} className="flex justify-between border-b border-line pb-2 text-xs"><span className="text-muted">{point.period_start}</span><span className="text-ink">{fmt(point.calls)} calls · {point.calls ? percent(point.errors / point.calls) : "N/A"} errors</span></div>)}{!tool.trend.length && <p className="py-3 text-sm text-muted">No trend evidence is available.</p>}</div></div></div>
  </section>;
}

function EvidenceView({
  analytics,
  dataMode,
  hasMyData,
  pageControls,
  incident,
  onViewTrace,
  onViewChange,
}: {
  analytics: Analytics;
  dataMode: DataMode;
  hasMyData: boolean;
  pageControls: ReactNode;
  incident: AlertIncident | null;
  onViewTrace: (sessionId: string, correlationHandle?: string | null) => void;
  onViewChange: (view: View) => void;
}) {
  return (
    <div>
      <PageIntro
        title="Evidence"
        description="Inspect bounded, redacted records only when the business question needs technical detail."
        question="What supporting detail explains the business signal I am looking at?"
        actions={pageControls}
      />
      {incident && (
        <IncidentEvidence incident={incident} example={dataMode === "example"} onBack={() => onViewChange("issues")} />
      )}
      <Panel
        title="Observed sessions"
        subtitle={
          dataMode === "example"
            ? "Choose an illustrative session to inspect its sample trace and see where a business task succeeded or failed."
            : "Choose an observed session to open bounded, redacted evidence when a business signal needs detail."
        }
        action={{
          label: "Back to Overview",
          onClick: () => onViewChange("overview"),
        }}
      >
        <div
          className="overflow-x-auto"
          role="region"
          aria-label="Scrollable table"
        >
          <p className="mb-3 text-[11px] text-faint">
            Scroll horizontally to inspect all columns.
          </p>
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              <tr>
                <th className="pb-3">Observed session</th>
                <th className="pb-3">Assistant</th>
                <th className="pb-3">Feature uses</th>
                <th className="pb-3">Evidence link</th>
                <th className="pb-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {analytics.workflows.map((workflow, index) => (
                <tr key={workflow.session_id}>
                  <td className="py-4 text-xs font-medium text-ink">Observed session {index + 1}</td>
                  <td className="py-4 text-muted">{workflow.client_name}</td>
                  <td className="py-4 text-muted">{fmt(workflow.calls)}</td>
                  <td className="py-4 text-muted">
                    <span title="TrackMCP could not link these calls into one session. Compare the events in the Evidence view to follow the work.">{correlationLabel(workflow.correlation_quality)}</span>
                  </td>
                  <td className="py-4">
                    <button
                      type="button"
                      onClick={() =>
                        onViewTrace(
                          workflow.session_id,
                          workflow.correlation_handle,
                        )
                      }
                      className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      {dataMode === "example" ? "View sample evidence" : "Open evidence"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!analytics.workflows.length && (
            <p className="py-8 text-sm text-muted">
              No observed sessions match the selected period.
            </p>
          )}
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted">
          <FileWarning size={13} />
          Results are bounded by the API. Some events may be omitted when the
          response is capped.
        </p>
      </Panel>
      {dataMode === "example" && (
        <ExampleEvidencePreview onViewTrace={onViewTrace} />
      )}
    </div>
  );
}

function IncidentEvidence({
  incident,
  example = false,
  onBack,
}: {
  incident: AlertIncident;
  example?: boolean;
  onBack: () => void;
}) {
  const [deliveries, setDeliveries] = useState<AlertDeliveryAttempt[]>([]);
  const [deliveryState, setDeliveryState] = useState<"idle" | "loading" | "ready" | "unavailable">(example ? "unavailable" : "idle");

  useEffect(() => {
    if (example) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) setDeliveryState("loading");
    });
    fetch(`/api/v1/alert-incidents/${encodeURIComponent(incident.id)}/deliveries?limit=20`, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error("delivery attempts unavailable");
      const body: unknown = await response.json();
      const rows = isRecord(body) && Array.isArray(body.data) ? body.data.filter(isRecord) as AlertDeliveryAttempt[] : [];
      setDeliveries(rows);
      setDeliveryState("ready");
    }).catch(() => {
      if (!controller.signal.aborted) {
        setDeliveries([]);
        setDeliveryState("unavailable");
      }
    });
    return () => controller.abort();
  }, [example, incident.id]);

  return (
    <Panel
      title="Incident evidence"
      subtitle="Bounded regression evidence from the workspace alert contract"
      action={{ label: "Back to Issues", onClick: onBack }}
    >
      <div className="grid gap-3 text-xs text-muted sm:grid-cols-2 lg:grid-cols-3">
        <p>
          <span className="font-semibold text-ink">State:</span>{" "}
          {incidentStateLabel(incident.state)}
        </p>
        <p>
          <span className="font-semibold text-ink">Metric:</span>{" "}
          {metricLabel(incident.metric)}
        </p>
        <p>
          <span className="font-semibold text-ink">Severity:</span>{" "}
          {incident.severity || "Not provided"}
        </p>
        <p>
          <span className="font-semibold text-ink">Scope:</span>{" "}
          {incident.scope.tool_name || "All capabilities"}
          {incident.scope.environment
            ? ` · ${incident.scope.environment}`
            : " · all environments"}
        </p>
        <p>
          <span className="font-semibold text-ink">Baseline:</span>{" "}
          {summaryLabel(incident.baseline, incident.metric)}
        </p>
        <p>
          <span className="font-semibold text-ink">Comparison:</span>{" "}
          {summaryLabel(incident.comparison, incident.metric)}
        </p>
        <p>
          <span className="font-semibold text-ink">Threshold:</span>{" "}
          {thresholdLabel(incident.threshold)}
        </p>
        <p>
          <span className="font-semibold text-ink">Data status:</span>{" "}
          {incident.data_status.replaceAll("_", " ")}
        </p>
        <p>
          <span className="font-semibold text-ink">Last seen:</span>{" "}
          {incidentDateLabel(incident.last_seen_at)}
        </p>
      </div>
      {incident.reasons.length > 0 && (
        <p className="mt-4 border border-line bg-paper p-3 text-xs text-muted">
          <span className="font-semibold text-ink">Review notes:</span>{" "}
          {incident.reasons.slice(0, 8).join(", ").replaceAll("_", " ")}.
        </p>
      )}
      <p className="mt-4 text-[11px] text-faint">
        Webhook secrets, raw delivery payloads, private telemetry, and
        unbounded JSON are not displayed. Notification delivery is shown only
        when the incident response provides it.
      </p>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer text-xs font-semibold text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          Notification attempts <span className="ml-1 font-normal text-faint">· bounded, redacted delivery metadata</span>
        </summary>
        <div className="mt-3">
          {deliveryState === "loading" && <p className="text-xs text-muted">Loading delivery attempts…</p>}
          {deliveryState === "unavailable" && <p className="text-xs text-muted">Delivery attempts are unavailable for this incident or sample data.</p>}
          {deliveryState === "ready" && !deliveries.length && <p className="text-xs text-muted">No delivery attempts are recorded for this incident.</p>}
          {deliveries.length > 0 && <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="border-b border-line text-[10px] uppercase tracking-[0.08em] text-faint"><tr><th className="pb-2">State</th><th className="pb-2">Attempt</th><th className="pb-2">HTTP</th><th className="pb-2">Started</th><th className="pb-2">Finished</th></tr></thead><tbody className="divide-y divide-line">{deliveries.map((delivery) => <tr key={delivery.id}><td className="py-2 font-medium text-ink">{delivery.state.replaceAll("_", " ")}</td><td className="py-2 text-muted">{delivery.attempt_number}</td><td className="py-2 text-muted">{delivery.http_status ?? "N/A"}</td><td className="py-2 text-muted">{incidentDateLabel(delivery.started_at)}</td><td className="py-2 text-muted">{incidentDateLabel(delivery.finished_at)}</td></tr>)}</tbody></table></div>}
          <p className="mt-3 text-[11px] text-faint">Destination identifiers, webhook secrets, error text, and delivery payloads are never shown.</p>
        </div>
      </details>
    </Panel>
  );
}

function SetupPanelSequence({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function SetupView({
  keys,
  workspaceId,
  analytics,
  error,
  working,
  onCreateWorkspace,
  onGenerateKey,
  onRevokeKey,
  onRotateKey,
  onRefresh,
  onOpenOverview,
  readOnly = false,
}: {
  keys: Key[];
  workspaceId: string | null;
  analytics: Analytics | null;
  error: string;
  working: boolean;
  onCreateWorkspace: () => void;
  onGenerateKey: (options?: KeyCreationOptions) => void;
  onRevokeKey: (id: string) => void;
  onRotateKey: (id: string) => void;
  onRefresh: () => void;
  onOpenOverview: () => void;
  readOnly?: boolean;
}) {
  type SetupPath = "sdk" | "otel";
  const [showRevokedKeys, setShowRevokedKeys] = useState(false);
  const [showAllActiveKeys, setShowAllActiveKeys] = useState(false);
  const readSetupValue = (key: string, fallback: string, maxLength: number) => {
    if (typeof window === "undefined") return fallback;
    try {
      return window.localStorage.getItem(key)?.slice(0, maxLength) || fallback;
    } catch {
      return fallback;
    }
  };
  type SetupContract = {
    setup?: {
      state?: string;
      connection_key?: { service?: string | null; environment?: string | null } | null;
      scope_match?: boolean | null;
      checks?: {
        connection_key_ready?: boolean;
        sdk_event_recognized?: boolean;
        mcp_method_observed?: boolean;
        transport_observed?: boolean;
        event_persisted?: boolean;
        privacy_policy_applied?: boolean;
        account_resolver_observed?: boolean | null;
        deployment_linked?: boolean;
      };
      readiness?: {
        required_completed?: number;
        required_total?: number;
        required_percentage?: number;
        required_checks?: string[];
        missing_checks?: string[];
        optional_identity?: boolean | null;
        identity_required?: boolean;
      };
      first_event?: { observed_at?: string | null; event_id_present?: boolean; event_type?: string | null; service?: string | null; environment?: string | null; ingestion_lag_seconds?: number | null } | null;
      caveat?: string;
      next_steps?: string[];
    };
  };
  const [language, setLanguage] = useState<"TypeScript" | "Python" | "Go" | ".NET">(
    "TypeScript",
  );
  const [setupPath, setSetupPath] = useState<SetupPath>("sdk");
  const [serviceName, setServiceName] = useState(() => readSetupValue("trackmcp.setup.service", "", 100));
  const [environmentName, setEnvironmentName] = useState(() => readSetupValue("trackmcp.setup.environment", "production", 64));
  const [scopeNewKey, setScopeNewKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [otelCopied, setOtelCopied] = useState(false);
  const [setupContract, setSetupContract] = useState<SetupContract | null>(null);
  const [setupContractWorkspaceId, setSetupContractWorkspaceId] = useState<string | null>(null);
  const [setupReloadToken, setSetupReloadToken] = useState(0);
  const [setupChecking, setSetupChecking] = useState(() => Boolean(workspaceId));

  const activeKeys = keys.filter((key) => !key.revoked_at);
  const revokedKeys = keys.filter((key) => Boolean(key.revoked_at));
  // The connection contract is a server read. Re-read it when the key set
  // changes so creating or revoking a key never leaves a stale "Not connected"
  // status next to the key list on the same page.
  const keysSignature = keys.map((key) => `${key.id}:${key.revoked_at ? "revoked" : "active"}`).join(",");
  const visibleKeys = [
    ...(showAllActiveKeys ? activeKeys : activeKeys.slice(0, 3)),
    ...(showRevokedKeys ? revokedKeys : []),
  ];

  const boundedService = serviceName.replace(/[^a-zA-Z0-9._ -]/g, "").trim().slice(0, 100);
  const boundedEnvironment = environmentName.replace(/[^a-zA-Z0-9._ -]/g, "").trim().slice(0, 64) || "production";
  const updateService = (value: string) => {
    const next = value.slice(0, 100);
    setServiceName(next);
    try { window.localStorage.setItem("trackmcp.setup.service", next); } catch { /* best effort */ }
  };
  const updateEnvironment = (value: string) => {
    const next = value.slice(0, 64);
    setEnvironmentName(next);
    try { window.localStorage.setItem("trackmcp.setup.environment", next); } catch { /* best effort */ }
  };
  const snippets = {
    TypeScript: `npm install @trackmcp/sdk\n\nimport { withTrackMCP } from "@trackmcp/sdk";\nexport default withTrackMCP(server, {\n  apiKey: process.env.TRACKMCP_KEY!,\n  service: "${boundedService || "my-mcp-server"}",\n  environment: "${boundedEnvironment}",\n});`,
    Python: `python3 -m pip install trackmcp\n\nimport os\nfrom trackmcp import with_trackmcp\napp = with_trackmcp(server, api_key=os.environ["TRACKMCP_KEY"], service="${boundedService || "my-mcp-server"}", environment="${boundedEnvironment}")`,
    Go: `# 1. Fetch the source package (no registry release yet):\ngit clone --filter=blob:none --no-checkout https://github.com/Krishna3956/CRV.git "$HOME/trackmcp-src"\ncd "$HOME/trackmcp-src" && git sparse-checkout set trackmcp-nextjs/packages/go-sdk && git checkout\n\n# 2. From your own server module, point the module at that checkout:\ngo mod edit -replace github.com/trackmcp/trackmcp-go="$HOME/trackmcp-src/trackmcp-nextjs/packages/go-sdk"\n\n# 3. After you add the import shown below:\ngo mod tidy\n\n// Use the reviewed source package until a registry release is published.\nclient := trackmcp.New(trackmcp.Options{\n  APIKey: os.Getenv("TRACKMCP_KEY"),\n  Service: "${boundedService || "my-mcp-server"}",\n  Environment: "${boundedEnvironment}",\n})`,
    ".NET": `# 1. Fetch the source package (no NuGet release yet):\ngit clone --filter=blob:none --no-checkout https://github.com/Krishna3956/CRV.git "$HOME/trackmcp-src"\ncd "$HOME/trackmcp-src" && git sparse-checkout set trackmcp-nextjs/packages/dotnet-sdk && git checkout\n\n# 2. From your own server project:\ndotnet add reference "$HOME/trackmcp-src/trackmcp-nextjs/packages/dotnet-sdk/TrackMcp.csproj"\n\nvar telemetry = new TrackMcpClient(new TrackMcpOptions(\n    Environment.GetEnvironmentVariable("TRACKMCP_KEY") ?? "",\n    "${boundedService || "my-mcp-server"}",\n    "${boundedEnvironment}"));`,
  };
  const otelEndpoint = "https://trackmcp.com/api/v1/otel/v1/traces";
  const documentationHref = `https://trackmcp.com/docs/${language === "TypeScript" ? "typescript" : language === "Python" ? "python" : language === "Go" ? "go" : "dotnet"}`;
  const hasActiveKey = keys.some((key) => !key.revoked_at);
  const setupSteps = !workspaceId
    ? [
      ["01", "Create a workspace", "Keep your server connections and analytics together."],
      ["02", "Create a connection key", "Use one key to authenticate your server."],
      ["03", "Send one event", "Make a real tool call, then verify it here."],
    ]
    : !hasActiveKey
      ? [
        ["01", "Create a connection key", "Use one key to authenticate your server."],
        ["02", "Install the SDK", "Use the language tab that matches your server."],
        ["03", "Send one event", "Make a real tool call, then verify it here."],
      ]
      : [
        ["01", "Use your active key", "Keep TRACKMCP_KEY in your server environment."],
        ["02", "Check the SDK setup", "Use the language tab that matches your server."],
        ["03", "Send one event", "Make a real tool call, then verify it here."],
      ];
  useEffect(() => {
    if (!workspaceId || readOnly) return;
    let cancelled = false;
    void fetch(`/api/v2/setup?workspace_id=${encodeURIComponent(workspaceId)}&days=30`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("setup status unavailable");
        return response.json() as Promise<SetupContract>;
      })
      .then((body) => {
        if (!cancelled) {
          setSetupContractWorkspaceId(workspaceId);
          setSetupContract(body);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSetupContractWorkspaceId(workspaceId);
          setSetupContract(null);
        }
      })
      .finally(() => {
        if (!cancelled) setSetupChecking(false);
      });
    return () => { cancelled = true; };
  }, [keysSignature, readOnly, setupReloadToken, workspaceId]);
  const activeSetupContract = setupContractWorkspaceId === workspaceId ? setupContract : null;
  const setupLoading = Boolean(workspaceId && (setupChecking || setupContractWorkspaceId !== workspaceId));
  const contractChecks = activeSetupContract?.setup?.checks;
  const firstEventLagSeconds = activeSetupContract?.setup?.first_event?.ingestion_lag_seconds;
  const firstEventIsStale = typeof firstEventLagSeconds === "number" && firstEventLagSeconds >= 15 * 60;
  const contractIdentity = contractChecks?.account_resolver_observed;
  const identityUnresolved = contractIdentity !== undefined && contractIdentity !== null
    ? contractIdentity === false
    : Boolean(
      analytics?.founder_os?.identity_coverage &&
      analytics.founder_os.identity_coverage.denominator > 0 &&
      analytics.founder_os.identity_coverage.value === 0,
    );
  const limitedCoverage = Boolean(analytics?.data_trust?.truncated);
  const contractState = activeSetupContract?.setup?.state;
  const connectionState: "no-key" | "checking" | "waiting" | "limited" | "truncated" | "identity" | "verified" | "error" = error
    ? "error"
    : contractState === "server_created" || !hasActiveKey
      ? "no-key"
      : contractState === "waiting_for_first_event"
        ? "waiting"
        : contractState === "connected_limited_coverage"
          ? "limited"
          : limitedCoverage
            ? "truncated"
            : contractState === "connected" || (analytics !== null && analytics.total_events > 0)
              ? identityUnresolved ? "identity" : "verified"
              : "checking";
  const hasObservedActivity = Boolean(
    analytics?.total_events ||
    contractState === "connected" ||
    contractState === "connected_limited_coverage",
  );
  const activeSetupStep = !workspaceId || !hasActiveKey
    ? 0
    : hasObservedActivity
      ? -1
      : 2;
  const stateCopy = {
    "no-key": [workspaceId ? "Create a connection key to begin" : "Create your workspace to begin", workspaceId ? "TrackMCP cannot verify an integration until a connection key is configured and your server sends an event." : "Your account is ready. Create a workspace first, then create a connection key for your server.", "Not connected", "border-line bg-paper text-muted", "bg-slate-400"],
    checking: ["Checking for recent server activity", "Your key is ready. We are checking the selected period for activity from your server.", "Checking", "border-brand/20 bg-brand-soft text-brand-strong", "bg-brand"],
    waiting: ["Waiting for your first event", "The key is ready, but key creation alone does not prove that an MCP event arrived. Configure TRACKMCP_KEY, restart the server, make one real tool call, then check again.", "Waiting for event", "border-amber-200 bg-amber-50 text-amber-800", "bg-amber-500"],
    limited: ["Connected, with a few details missing", "TrackMCP received your event. Some optional evidence was not reported, so a few rows stay blank until the server sends it. Nothing is broken and your data is not partial.", "Connected, limited detail", "border-amber-200 bg-amber-50 text-amber-800", "bg-amber-500"],
    truncated: ["Showing a bounded window", "This view read the most recent events in the selected range and stopped at a safety limit, so counts are a floor rather than a total. Narrow the date range for an exact count.", "Partial window", "border-amber-200 bg-amber-50 text-amber-800", "bg-amber-500"],
    identity: ["Activity is verified; account grouping is unavailable", "The first event is confirmed, but no account grouping was available. TrackMCP will not present this as a unique person or organization.", "Account grouping unavailable", "border-brand/20 bg-brand-soft text-brand-strong", "bg-brand"],
    verified: ["First server activity verified", "TrackMCP has observed activity from this workspace. Open Overview to inspect the evidence window, assistants, capabilities, and outcomes.", "First activity verified", "border-brand/30 bg-brand-soft/40 text-brand-strong", "bg-brand"],
    error: ["We could not check your connection", "Your key was not changed. Retry the check, then confirm the server is running and can reach the TrackMCP ingest URL.", "Check failed", "border-red-200 bg-red-50 text-red-800", "bg-red-500"],
  }[connectionState] as unknown as readonly [string, string, string, string, string];
  const identityResolved: boolean | null = contractIdentity !== undefined
    ? contractIdentity
    : analytics?.founder_os?.identity_coverage && analytics.founder_os.identity_coverage.denominator > 0
      ? analytics.founder_os.identity_coverage.value === null
        ? null
        : analytics.founder_os.identity_coverage.value > 0
      : null;
  const checks = [
    ["Connection authorized", contractChecks?.connection_key_ready ?? hasActiveKey],
    ["Server activity recognized", contractChecks?.sdk_event_recognized ?? (connectionState === "verified" || connectionState === "limited" || connectionState === "identity")],
    ["MCP work observed", contractChecks?.mcp_method_observed ?? Boolean(analytics?.tool_calls)],
    ["Connection method identified", contractChecks?.transport_observed ?? null],
    ["Activity saved", contractChecks?.event_persisted ?? (analytics ? analytics.total_events > 0 : null)],
    ["Privacy rules applied", contractChecks?.privacy_policy_applied ?? (analytics ? analytics.total_events > 0 : null)],
    ["Optional account grouping", identityResolved],
    ["Server details identified", contractChecks?.deployment_linked ?? null],
  ] as const;
  // Count only the rows the panel renders as required, from the same key list
  // the server uses, so the percentage always matches the ticks above it.
  const requiredCheckKeyByLabel: Record<string, string> = {
    "Connection authorized": "connection_key_ready",
    "Server activity recognized": "sdk_event_recognized",
    "MCP work observed": "mcp_method_observed",
    "Connection method identified": "transport_observed",
    "Activity saved": "event_persisted",
    "Privacy rules applied": "privacy_policy_applied",
  };
  const requiredCheckKeys = activeSetupContract?.setup?.readiness?.required_checks?.length
    ? activeSetupContract.setup.readiness.required_checks
    : Object.values(requiredCheckKeyByLabel);
  const readinessRows = checks.filter(([label]) => requiredCheckKeys.includes(requiredCheckKeyByLabel[label] ?? ""));
  const readinessTotal = readinessRows.length;
  const readinessDone = readinessRows.filter(([, done]) => done === true).length;
  const readinessPercentage = readinessTotal ? Math.round((readinessDone / readinessTotal) * 100) : 0;
  // Observed labels come from analytics, but the setup contract sees the first
  // event even when the analytics window does not, so fall back to it rather
  // than claiming nothing was observed on a page that shows the event above.
  const firstEventService = activeSetupContract?.setup?.first_event?.service || null;
  const firstEventEnvironment = activeSetupContract?.setup?.first_event?.environment || null;
  const observedServices = analytics?.services?.length ? analytics.services : firstEventService ? [firstEventService] : [];
  const observedEnvironments = analytics?.environments?.length ? analytics.environments : firstEventEnvironment ? [firstEventEnvironment] : [];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippets[language]);
      trackActivationEvent("setup_snippet_copied", { language, package: language === "TypeScript" ? "@trackmcp/sdk" : "trackmcp" });
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  const copyOtelEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(otelEndpoint);
      setOtelCopied(true);
      window.setTimeout(() => setOtelCopied(false), 1600);
    } catch {
      setOtelCopied(false);
    }
  };
  const selectSetupPath = (path: SetupPath) => {
    setSetupPath(path);
    window.requestAnimationFrame(() => {
      document.getElementById("setup-path-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  const focusSetupPrimaryAction = () => {
    const action = document.getElementById("setup-primary-action");
    action?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (action instanceof HTMLButtonElement) action.focus({ preventScroll: true });
  };
  const retrySetupCheck = () => {
    if (!workspaceId || setupLoading) return;
    setSetupChecking(true);
    setSetupReloadToken((value) => value + 1);
    onRefresh();
  };
  return (
    <div>
      {readOnly && (
        <div className="mb-5 border border-brand/20 bg-brand-soft/25 px-4 py-3 text-xs text-brand-strong" role="note">
          This is a guided example of the setup experience. No workspace, key, or server settings can be changed from the homepage preview.
        </div>
      )}
      <PageIntro
        title="Setup"
        description="Three steps to a verified MCP event. Advanced controls stay below until you need them."
        question="Is TrackMCP receiving activity, and what is the next step if it is not?"
      />
      <section className="mb-6 grid gap-3 rounded-2xl border border-brand/20 bg-brand-soft/25 p-4 sm:grid-cols-3 sm:p-5" aria-label="Setup steps">
        {setupSteps.map(([number, title, detail], index) => (
          <div
            key={title}
            aria-current={index === activeSetupStep ? "step" : undefined}
            className={"flex items-start gap-3 rounded-xl px-3 py-3 " + (index === activeSetupStep ? "bg-white shadow-sm ring-1 ring-brand/20" : "bg-white/55")}
          >
            <span className={"grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold " + (index === activeSetupStep ? "bg-brand text-white" : "bg-brand-soft text-brand-strong")}>{number}</span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink">{title}</p>
                {index === activeSetupStep && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand-strong">Next</span>}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{detail}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-[0_20px_45px_-38px_rgba(22,163,74,0.14)] sm:p-6" aria-labelledby="setup-status-title" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-strong">Connection status</p>
            <h2 id="setup-status-title" className="mt-1 text-lg font-semibold text-ink">
              {stateCopy[0]}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
              {stateCopy[1]}
            </p>
            {connectionState === "no-key" && (
              <button
                type="button"
                onClick={() => {
                  if (!workspaceId) {
                    onCreateWorkspace();
                  } else {
                    focusSetupPrimaryAction();
                  }
                }}
                disabled={readOnly || working}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-strong px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                {workspaceId ? "Create connection key" : "Create workspace"} <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
            {(connectionState === "verified" || connectionState === "identity" || connectionState === "limited" || connectionState === "truncated") && (
              <button
                type="button"
                onClick={onOpenOverview}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-brand px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                Open Overview <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className={"inline-flex items-center gap-2 border px-3 py-2 text-xs font-semibold " + stateCopy[3]}>
              <span className={"h-2 w-2 rounded-full " + stateCopy[4]} aria-hidden="true" />
              {stateCopy[2]}
            </span>
            <button
              type="button"
              onClick={retrySetupCheck}
              disabled={!workspaceId || setupLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              aria-label="Refresh setup check"
            >
              <RefreshCw size={13} className={setupLoading ? "animate-spin" : ""} aria-hidden="true" />
              {setupLoading ? "Checking…" : "Refresh setup check"}
            </button>
          </div>
        </div>
        <details className="mt-5 border-t border-line pt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span>Setup evidence <span className="ml-1 font-normal text-muted">Optional technical detail</span></span>
            <span className="font-medium text-brand-strong">View checks</span>
          </summary>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-4">
            {checks.map(([label, done]) => (
              <div key={label} className="flex items-center gap-2 border border-line bg-paper px-3 py-2 text-muted">
                <span className={"grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold " + (done === null ? "bg-white text-faint" : done ? "bg-brand-soft text-brand-strong" : "bg-white text-faint")} aria-hidden="true">
                {done === null ? "?" : done ? "✓" : "—"}
                </span>
                {label}
              </div>
            ))}
          </div>
          {activeSetupContract?.setup?.readiness && (
            <div className="mt-4 border-t border-line pt-4" aria-label="Setup readiness">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">Required setup evidence</p>
                <p className="text-xs font-medium text-muted">
                  {readinessDone}/{readinessTotal} checks · {readinessPercentage}%
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden bg-paper" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={readinessPercentage}>
                <div className="h-full bg-brand transition-[width]" style={{ width: `${Math.min(100, Math.max(0, readinessPercentage))}%` }} />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                This counts the six required rows above and nothing else. Account grouping and server details are optional and never block a connected state.
              </p>
            </div>
          )}
          {(activeSetupContract?.setup?.caveat || activeSetupContract?.setup?.next_steps?.length || activeSetupContract?.setup?.first_event) && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink">Latest check details</p>
              {activeSetupContract.setup.caveat && <p className="mt-2 border-l-2 border-line-strong pl-3 text-[11px] leading-relaxed text-muted">{activeSetupContract.setup.caveat}</p>}
              {activeSetupContract.setup.next_steps?.length ? <ol className="mt-2 list-decimal space-y-1 pl-5 text-[11px] leading-relaxed text-muted">{activeSetupContract.setup.next_steps.slice(0, 4).map((step) => <li key={step}>{step}</li>)}</ol> : null}
              {activeSetupContract.setup.first_event && <p className="mt-2 text-[11px] text-faint">First event scope: {activeSetupContract.setup.first_event.service || "service not reported"} · {activeSetupContract.setup.first_event.environment || "environment not reported"}{typeof activeSetupContract.setup.first_event.ingestion_lag_seconds === "number" ? ` · ${activeSetupContract.setup.first_event.ingestion_lag_seconds < 60 ? `${activeSetupContract.setup.first_event.ingestion_lag_seconds}s` : `${Math.floor(activeSetupContract.setup.first_event.ingestion_lag_seconds / 60)}m`} lag` : ""}</p>}
              {firstEventIsStale && <p className="mt-2 border-l-2 border-amber-400 pl-3 text-[11px] leading-relaxed text-amber-800">This is historical ingestion evidence, not a current health check. Make a fresh MCP call and refresh this page before diagnosing the running server.</p>}
            </div>
          )}
        </details>
        {activeSetupContract?.setup?.connection_key && (
          <details
            className="mt-5 border-t border-line pt-4"
            open={activeSetupContract.setup.scope_match === false}
            aria-label="Active connection key details"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <span>Key details <span className="ml-1 font-normal text-muted">Optional technical detail</span></span>
              <span className="text-[11px] font-medium text-brand-strong">View scope</span>
            </summary>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">Active key scope</p>
              <span className="text-[11px] text-muted">Secret value never shown</span>
            </div>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <div className="border border-line bg-paper px-3 py-2">
                <span className="text-faint">Server</span>
                <span className="ml-2 font-medium text-ink">{activeSetupContract.setup.connection_key.service || "Any server"}</span>
              </div>
              <div className="border border-line bg-paper px-3 py-2">
                <span className="text-faint">Environment</span>
                <span className="ml-2 font-medium text-ink">{activeSetupContract.setup.connection_key.environment || "Any environment"}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Your server activity must use these labels when they are set. A mismatched label is rejected without changing the key.
            </p>
            {activeSetupContract.setup.scope_match === false && (
              <div className="mt-3 border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900" role="alert">
                The latest observed event does not match this key scope. Update the server/environment values in your SDK configuration or create a key with the intended scope, then send another event.
              </div>
            )}
          </details>
        )}
        {connectionState === "error" && (
          <button
            type="button"
            onClick={retrySetupCheck}
              disabled={setupLoading}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
          >
            <RefreshCw size={13} className={setupLoading ? "animate-spin" : ""} /> {setupLoading ? "Checking…" : "Retry connection check"}
          </button>
        )}
      </section>
      <section className="mb-6 rounded-2xl border border-line bg-white p-5 sm:p-6" aria-labelledby="setup-methods-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-strong">Choose a connection path</p>
            <h2 id="setup-methods-title" className="mt-1 text-lg font-semibold text-ink">Connect your server</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">Choose one of the two supported paths. The next section changes to match your choice.</p>
          </div>
          <a href="/docs" className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Compare setup guides <ArrowRight size={12} /></a>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Connection path">
          <button
            type="button"
            role="tab"
            id="setup-path-tab-sdk"
            aria-selected={setupPath === "sdk"}
            aria-controls="setup-path-panel"
            onClick={() => selectSetupPath("sdk")}
            className={"cursor-pointer rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (setupPath === "sdk" ? "border-brand bg-brand-soft/35 text-ink" : "border-line bg-paper text-muted hover:border-brand/40 hover:bg-brand-soft/15")}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-semibold">SDK <ArrowRight size={14} className={setupPath === "sdk" ? "text-brand-strong" : "text-faint"} /></span>
            <span className="mt-1 block text-[11px] leading-relaxed">Recommended for TypeScript, Python, Go, and .NET servers.</span>
          </button>
          <button
            type="button"
            role="tab"
            id="setup-path-tab-otel"
            aria-selected={setupPath === "otel"}
            aria-controls="setup-path-panel"
            onClick={() => selectSetupPath("otel")}
            className={"cursor-pointer rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " + (setupPath === "otel" ? "border-brand bg-brand-soft/35 text-ink" : "border-line bg-paper text-muted hover:border-brand/40 hover:bg-brand-soft/15")}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-semibold">OpenTelemetry <ArrowRight size={14} className={setupPath === "otel" ? "text-brand-strong" : "text-faint"} /></span>
            <span className="mt-1 block text-[11px] leading-relaxed">Use an existing OTLP/HTTP collector when you do not want native SDK instrumentation.</span>
          </button>
        </div>
      </section>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
        <SetupPanelSequence>
        <Panel
          title={setupPath === "sdk" ? "Connect with the SDK" : "Connect with OpenTelemetry"}
          subtitle={setupPath === "sdk" ? "Keep the key in your server environment; never commit it" : "Send bounded OTLP/HTTP traces with the connection key"}
          action={{
            label: setupPath === "sdk" ? "Read SDK docs" : "Read OpenTelemetry docs",
            href: setupPath === "sdk" ? documentationHref : "/docs/opentelemetry",
          }}
        >
          <div id="setup-path-panel" role="tabpanel" aria-live="polite" aria-labelledby={setupPath === "sdk" ? "setup-path-tab-sdk" : "setup-path-tab-otel"} className="scroll-mt-24">
          {setupPath === "sdk" ? (
          <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-ink">
              <span className="flex items-center gap-1.5">Server name <InfoHint label="About server name" text="A bounded label supplied by your server and used to group activity. It is not a TrackMCP deployment record." /></span>
              <input
                value={serviceName}
                onChange={(event) => updateService(event.target.value)}
                disabled={readOnly}
                maxLength={100}
                placeholder="my-mcp-server"
                className="mt-1.5 block w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm font-normal text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </label>
            <label className="text-xs font-semibold text-ink">
              <span className="flex items-center gap-1.5">Environment <InfoHint label="About environment" text="A bounded label such as production, staging, or local. It is supplied by your server and does not identify a person." /></span>
              <input
                value={environmentName}
                onChange={(event) => updateEnvironment(event.target.value)}
                disabled={readOnly}
                maxLength={64}
                placeholder="production"
                className="mt-1.5 block w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm font-normal text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </label>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-faint">These labels are supplied by your server. They are not a TrackMCP deployment record and do not identify a person or customer.</p>
          <div className="mt-4 flex gap-1 border-b border-line pb-2" role="tablist" aria-label="SDK setup language">
            {(["TypeScript", "Python", "Go", ".NET"] as const).map((item) => (
              <button
                type="button"
                key={item}
                id={`setup-tab-${item.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                role="tab"
                aria-selected={language === item}
                aria-controls="setup-code-panel"
                onClick={() => setLanguage(item)}
                className={
                  "cursor-pointer px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
                  (language === item
                    ? "border-b-2 border-brand text-brand-strong"
                    : "text-muted hover:text-ink")
                }
              >
                {item}
              </button>
            ))}
          </div>
          <div id="setup-code-panel" role="tabpanel" aria-live="polite" aria-labelledby={`setup-tab-${language.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
          <pre className="mt-4 overflow-x-auto rounded-md bg-[#101713] p-5 font-mono text-xs leading-relaxed text-white">
            <code>{snippets[language]}</code>
          </pre>
          <button
            type="button"
            onClick={() => void copy()}
            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {copied ? (
              <Check size={13} className="text-brand-strong" aria-hidden="true" />
            ) : (
              <Clipboard size={13} aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy setup"}
          </button>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Collection is fail-open; existing privacy and redaction rules apply.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Using an existing collector? <a href="/docs/opentelemetry" className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open the OpenTelemetry setup guide <ArrowRight size={12} className="inline" /></a>
          </p>
          {language === "TypeScript" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Recommended: run <code className="font-mono text-ink">npx @trackmcp/cli init</code> first. Use a manual package-manager install only as a library-only fallback.
            </p>
          )}
          {language === "Python" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Install <code className="font-mono text-ink">trackmcp</code>, then add a workspace connection key to the server environment.
            </p>
          )}
          {language === "Go" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Go uses the reviewed source package for now. <a href="/docs/go" className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open the Go guide</a>.
            </p>
          )}
          {language === ".NET" && (
            <p className="mt-3 text-xs leading-relaxed text-muted">
              .NET uses the reviewed source package for now. <a href="/docs/dotnet" className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open the .NET guide</a>.
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Set <code className="font-mono text-ink">TRACKMCP_KEY</code>, restart the server, and make one tool call. Data appears after the first event.
          </p>
          </div>
          </>
          ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-brand/20 bg-brand-soft/20 p-4">
              <p className="text-sm font-semibold text-ink">Collector endpoint</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">Point your collector at this OTLP/HTTP endpoint and authenticate with the connection key you create below.</p>
              <code className="mt-3 block overflow-x-auto rounded bg-ink px-3 py-2 text-[11px] text-white">{otelEndpoint}</code>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void copyOtelEndpoint()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <Clipboard size={13} /> {otelCopied ? "Copied" : "Copy endpoint"}
                </button>
                <a href="/docs/opentelemetry" className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} /></a>
              </div>
            </div>
            <div className="grid gap-2 text-xs sm:grid-cols-3">
              <div className="border border-line bg-paper p-3"><p className="font-semibold text-ink">1. Create a key</p><p className="mt-1 leading-relaxed text-muted">Use the connection key panel below.</p></div>
              <div className="border border-line bg-paper p-3"><p className="font-semibold text-ink">2. Configure the collector</p><p className="mt-1 leading-relaxed text-muted">Set the endpoint and Authorization header.</p></div>
              <div className="border border-line bg-paper p-3"><p className="font-semibold text-ink">3. Send one trace</p><p className="mt-1 leading-relaxed text-muted">Refresh this page to verify the first event.</p></div>
            </div>
            <p className="text-[11px] leading-relaxed text-muted">Native SDK instrumentation remains the recommended path for complete MCP semantics. OpenTelemetry is the right choice when a collector already exists.</p>
          </div>
          )}
          </div>
        </Panel>
        <Panel
          title={workspaceId ? "Connection keys" : "Create your workspace"}
          subtitle={workspaceId ? "Full secrets are shown only at creation" : "A workspace is required before you can create a connection key"}
        >
          {!workspaceId ? (
            <div>
              <p className="text-sm leading-relaxed text-muted">Create a workspace to organize your server connections and analytics. You can create a connection key immediately afterward.</p>
              <button
                type="button"
                onClick={onCreateWorkspace}
                disabled={readOnly || working}
                id="setup-primary-action"
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <KeyRound size={15} />
                {working ? "Creating workspace…" : "Create workspace"}
              </button>
            </div>
          ) : (
            <>
              {keys.some((key) => key.revoked_at) && (
                <button
                  type="button"
                  aria-expanded={showRevokedKeys}
                  onClick={() => setShowRevokedKeys((visible) => !visible)}
                  className="mb-3 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {showRevokedKeys ? "Hide revoked keys" : `Show revoked keys (${keys.filter((key) => key.revoked_at).length})`}
                </button>
              )}
              {activeKeys.length > 3 && (
                <button
                  type="button"
                  aria-expanded={showAllActiveKeys}
                  onClick={() => setShowAllActiveKeys((visible) => !visible)}
                  className="mb-3 ml-3 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {showAllActiveKeys ? "Show fewer active keys" : `Show all active keys (${activeKeys.length})`}
                </button>
              )}
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {visibleKeys.map((key) => (
                  <div
                    key={key.id}
                    className="flex items-center justify-between gap-3 border border-line bg-paper px-3.5 py-3"
                  >
                    <div>
                      <p className="font-mono text-xs text-ink">
                        {key.key_prefix}••••••
                      </p>
                      <p className="mt-1 text-[11px] text-muted">
                        {key.name} · {key.revoked_at ? "Revoked" : "Active"}
                        {!key.revoked_at && <span className="text-faint"> · {key.last_used_at ? `last used ${new Date(key.last_used_at).toLocaleDateString()}` : "not used yet"}</span>}
                        {(key.service_scope || key.environment_scope) && (
                          <span className="text-faint"> · {key.service_scope || "any service"} / {key.environment_scope || "any environment"}</span>
                        )}
                      </p>
                    </div>
                    {!key.revoked_at && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onRotateKey(key.id)}
                          disabled={readOnly || working}
                          className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                          Rotate
                        </button>
                        <button
                          type="button"
                          onClick={() => onRevokeKey(key.id)}
                          disabled={readOnly || working}
                          className="cursor-pointer text-xs font-semibold text-red-700 hover:underline disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        >
                          Revoke
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {!visibleKeys.length && (
                  <p className="py-4 text-sm text-muted">
                    {activeKeys.length ? "No active connection key is currently shown." : "No connection key exists yet."}
                  </p>
                )}
              </div>
              <details className="mt-4 border-t border-line pt-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <span>Advanced key scope <span className="ml-1 font-normal text-muted">optional</span></span>
                  <span className="text-[11px] font-medium text-brand-strong">Configure</span>
                </summary>
                <div className="mt-3 rounded-lg border border-line bg-paper p-3">
                  <label className="flex cursor-pointer items-start gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={scopeNewKey}
                          onChange={(event) => setScopeNewKey(event.target.checked)}
                          disabled={readOnly}
                      className="mt-0.5 h-4 w-4 cursor-pointer rounded border-line-strong text-brand focus:ring-brand"
                    />
                    <span>Restrict this key to the server and environment below <InfoHint label="About scoped keys" text="Scoped keys reject telemetry with different server or environment labels. Leave this off for a workspace-wide key." /></span>
                  </label>
                  {scopeNewKey && (
                    <div className="mt-3 grid gap-3 pl-6 sm:grid-cols-2">
                      <label className="text-[11px] font-semibold text-ink">
                        <span className="flex items-center gap-1.5">Service scope <InfoHint label="About service scope" text="Only telemetry carrying this exact bounded server label is accepted for the key." /></span>
                        <input
                          value={serviceName}
                          onChange={(event) => updateService(event.target.value)}
                          disabled={readOnly}
                          maxLength={100}
                          placeholder="my-mcp-server"
                          className="mt-1 block w-full rounded-md border border-line-strong bg-white px-2.5 py-2 text-xs font-normal text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        />
                      </label>
                      <label className="text-[11px] font-semibold text-ink">
                        <span className="flex items-center gap-1.5">Environment scope <InfoHint label="About environment scope" text="Only telemetry carrying this exact bounded environment label is accepted for the key." /></span>
                        <input
                          value={environmentName}
                          onChange={(event) => updateEnvironment(event.target.value)}
                          disabled={readOnly}
                          maxLength={64}
                          placeholder="production"
                          className="mt-1 block w-full rounded-md border border-line-strong bg-white px-2.5 py-2 text-xs font-normal text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        />
                      </label>
                    </div>
                  )}
                  {!scopeNewKey && <p className="mt-2 pl-6 text-[11px] leading-relaxed text-muted">Use a workspace-wide key first. Add a scope only when labels are stable.</p>}
                </div>
              </details>
              <button
                type="button"
                onClick={() => onGenerateKey(scopeNewKey ? { serviceScope: boundedService, environmentScope: boundedEnvironment } : undefined)}
                disabled={readOnly || working}
                id="setup-primary-action"
              className={
                "mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand " +
                (activeKeys.length
                  ? "border border-line-strong bg-white text-body hover:bg-paper"
                  : "bg-brand-strong text-white shadow-[0_10px_24px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong")
              }
              >
                <KeyRound size={15} />
                {working ? "Creating…" : activeKeys.length ? "Create another key" : "Create connection key"}
              </button>
            </>
          )}
        </Panel>
        </SetupPanelSequence>
      </div>
      <details className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_20px_45px_-38px_rgba(22,163,74,0.14)] sm:p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span>Observed connection details <span className="ml-2 text-xs font-normal text-muted">Optional detail for product and engineering teams</span></span>
          <span className="text-xs font-medium text-brand-strong">View details</span>
        </summary>
        <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted">
          These labels help compare environments. They are not deployment health checks. The setup steps above are all you need to start.
        </p>
        <div className="mt-4">
          {observedServices.length || observedEnvironments.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <ScopeValue label="Observed server" values={observedServices} empty="No service name observed yet" />
              <ScopeValue label="Observed environment" values={observedEnvironments} empty="No environment observed yet" />
              <div className="border border-line bg-paper p-3 sm:col-span-2">
                <p className="dashboard-label text-faint">Deployment linkage</p>
                <p className="mt-2 text-sm font-semibold text-ink">
                  {analytics?.deployment_summary ? `${fmt(analytics.deployment_summary.observed_deployments)} observed deployment signals` : "No deployment linkage observed yet"}
                </p>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  {analytics?.deployment_summary ? `${fmt(analytics.deployment_summary.linked_events)} events included deployment linkage. This is not release health.` : "No deployment identifier was reported in this window."}
                </p>
              </div>
            </div>
          ) : (
            <StateNote
              title="Waiting for a server event"
              body="After the first event, TrackMCP shows the service and environment labels reported by the server."
            />
          )}
        </div>
      </details>
      <details className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_20px_45px_-38px_rgba(22,163,74,0.14)] sm:p-6">
        <summary className="flex cursor-pointer list-none items-center gap-3 text-[15px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-paper text-muted"><Info size={17} /></span>
          <span>Know what you are sharing <span className="ml-2 text-xs font-normal text-muted">Privacy and data flow</span></span>
        </summary>
        <p className="mt-3 text-xs leading-relaxed text-muted">TrackMCP receives bounded activity metadata to explain how your MCP is used, where work succeeds, and where it needs attention. <a href="/privacy" className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Read the privacy details</a>.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="border border-line bg-paper p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              How it flows
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Your server SDK observes events, redacts and bounds them locally,
              then sends the activity metadata over HTTPS to TrackMCP.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              What we can show
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Clients, sessions, tool names, timing, status, errors, correlation,
              and explicit workflow outcomes. Payload fields are bounded and
              redacted.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
              What is protected
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Recognized passwords, tokens, emails, credential text, and private
              keys are redacted locally. We do not request source code,
              repositories, or files. Use Metadata mode to omit tool arguments
              and results entirely.
            </p>
          </div>
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-faint">
          No proxying or tool execution is involved. You can revoke the key at
          any time; your server controls which optional context it reports.
          Never put secrets in custom telemetry fields.
        </p>
      </details>
      <PrivacyControls workspaceId={workspaceId} />
      <details className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-[0_20px_45px_-38px_rgba(22,163,74,0.14)] sm:p-6">
        <summary className="cursor-pointer text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          Other connection methods <span className="ml-2 text-xs font-normal text-muted">OpenTelemetry, Go, .NET, tester, and auth guides</span>
        </summary>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">Node client transport observer</p>
              <a href="/docs/typescript#transport-observer" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Observe client-side MCP traffic from Node with the metadata-only adapter. It supports official stdio, Streamable HTTP, and SSE transports and stays fail-open.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">Go server SDK</p>
              <a href="/docs/go" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Add bounded, fail-open telemetry at your Go MCP middleware or transport boundary. The guide includes source-package installation, flush, identity, and transport-failure examples.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">.NET server SDK</p>
              <a href="/docs/dotnet" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Instrument an ASP.NET or .NET MCP boundary with bounded, fail-open capture. The guide covers source-reference setup, flush, identity, and transport-failure handling.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">OpenTelemetry</p>
              <a href="/docs/opentelemetry" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              TrackMCP provides a bounded, privacy-safe OTLP/HTTP JSON or protobuf receiver (gRPC is not enabled). Native SDK instrumentation remains the recommended path for complete MCP semantics; unsupported spans are reported rather than silently treated as successes.
            </p>
            <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
              Pilot note: the public edge may return an HTML 403 to default automated server-to-server user agents before the OTEL receiver sees the request. Current SDK delivery uses an edge-compatible user agent; treat an HTML 403 as rejected telemetry and use the trusted App Runner origin for controlled collector verification.
            </p>
            <code className="mt-3 block overflow-x-auto rounded bg-ink px-3 py-2 text-[11px] text-white">{otelEndpoint}</code>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void copyOtelEndpoint()} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <Clipboard size={13} /> {otelCopied ? "Copied" : "Copy endpoint"}
              </button>
              <span className="text-[11px] text-faint">POST JSON or protobuf · auth with a workspace connection key</span>
            </div>
          </div>
          <div className="border border-line bg-paper p-4">
            <p className="text-sm font-semibold text-ink">Proxy or stdio launcher</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              A proxy or launcher is not a replacement for native instrumentation today. It can provide limited transport coverage only after a separate integration is configured.
            </p>
            <a href="/docs/protocol" className="mt-3 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Read transport boundaries <ArrowRight size={12} aria-hidden="true" /></a>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">MCP server tester</p>
              <a href="/tools/mcp-server-tester" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open tester <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Run a bounded, read-only discovery check against a reachable MCP endpoint. The tester does not replace SDK instrumentation or prove customer authorization.
            </p>
          </div>
          <div className="border border-line bg-paper p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">Authentication and OAuth</p>
              <a href="/docs/authentication" className="cursor-pointer text-xs font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Open guide <ArrowRight size={12} className="inline" /></a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Keep dashboard sessions, telemetry keys, and customer MCP authorization separate. TrackMCP records bounded outcomes from your provider; it does not issue, exchange, or inspect OAuth tokens.
            </p>
          </div>
        </div>
      </details>
    </div>
  );
}

function ScopeValue({ label, values, empty }: { label: string; values: string[]; empty: string }) {
  return (
    <div className="border border-line bg-paper p-3">
      <p className="dashboard-label text-faint">{label}</p>
      <p className="mt-2 text-sm font-semibold text-ink">{values.length ? values.join(", ") : empty}</p>
      <p className="mt-2 text-[11px] leading-relaxed text-muted">Bounded labels only; raw payloads are not displayed.</p>
    </div>
  );
}

function PrivacyControls({ workspaceId }: { workspaceId: string | null }) {
  const [state, setState] = useState<"idle" | "submitting" | "submitted" | "error">("idle");
  const [message, setMessage] = useState("");
  const exportHref = workspaceId
    ? `/api/v1/account/export?workspace_id=${encodeURIComponent(workspaceId)}&limit=1000`
    : "/api/v1/account/export?limit=1000";
  const requestDeletion = async () => {
    if (!window.confirm("Submit a privacy deletion request for this workspace? TrackMCP will record the request for review; it will not delete data immediately.")) return;
    setState("submitting");
    setMessage("");
    try {
      const response = await fetch("/api/v1/account/privacy-request", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ request_type: "delete", workspace_id: workspaceId, idempotency_key: crypto.randomUUID(), reason_category: "user_requested" }),
      });
      const body = await response.json() as { request?: { id?: string; status?: string }; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not submit the privacy request.");
      setState("submitted");
      setMessage(body.request?.id ? `Request recorded: ${body.request.id}` : "Request recorded for review.");
    } catch (reason) {
      setState("error");
      setMessage(reason instanceof Error ? reason.message : "Could not submit the privacy request.");
    }
  };
  return (
    <details className="mt-6 border border-line bg-white p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center gap-3 text-[15px] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-paper text-muted"><ShieldCheck size={17} /></span>
        <span>Your data controls <span className="ml-2 text-xs font-normal text-muted">Export and deletion requests</span></span>
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-muted">Download a bounded, secret-free export or submit a deletion request for review. A request is not an immediate destructive operation. <a href="/docs/reference#privacy" className="cursor-pointer font-semibold text-brand-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Read privacy limits</a></p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a href={exportHref} target="_blank" rel="noreferrer" className="inline-flex cursor-pointer items-center gap-1.5 border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><ExternalLink size={13} /> Download data export</a>
        <button type="button" onClick={() => void requestDeletion()} disabled={state === "submitting"} className="inline-flex cursor-pointer items-center gap-1.5 border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">{state === "submitting" ? "Submitting…" : "Request deletion review"}</button>
      </div>
      {message && <p className={"mt-3 text-xs " + (state === "error" ? "text-red-700" : "text-muted")} role={state === "error" ? "alert" : "status"}>{message}</p>}
    </details>
  );
}

// Kept as an inert compatibility artifact for old worktree references; no route renders it.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function DashboardOnboarding({
  workspace,
  working,
  error,
  hasKey,
  newKey,
  onCreateWorkspace,
  onGenerateKey,
  onOpenDashboard,
}: {
  workspace: Workspace | null;
  working: boolean;
  error: string;
  hasKey: boolean;
  newKey: string;
  onCreateWorkspace: (details?: SetupDetails) => void;
  onGenerateKey: () => void;
  onOpenDashboard: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section className="mx-auto max-w-3xl border border-line bg-white p-6 sm:p-8">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-strong">
        Activate / setup
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
        {workspace ? "Create a connection key" : "Create your workspace"}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This route is for a missing workspace or connection key. Returning users with
        an active key open Overview directly.
      </p>
      <div className="mt-7 space-y-4">
        <div className="border border-line bg-paper p-4">
          <p className="text-sm font-semibold text-ink">
            {workspace ? "Connection key" : "Workspace"}
          </p>
          <p className="mt-1 text-xs text-muted">
            {workspace
              ? "The key authenticates telemetry from the server environment to this workspace."
              : "Create a workspace without asking for first or last name again; signup already collected account details."}
          </p>
          {hasKey && newKey ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="rounded-md bg-ink px-3 py-2 font-mono text-xs text-white">
                {newKey}
              </code>
              <button
                type="button"
                onClick={() => void copy()}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {copied ? (
                  <Check size={13} className="text-brand-strong" aria-hidden="true" />
                ) : (
                  <Clipboard size={13} aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy key"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                workspace ? onGenerateKey() : onCreateWorkspace()
              }
              disabled={working}
              className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-strong px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {working
                ? "Working…"
                : workspace
                  ? "Create connection key"
                  : "Create workspace"}
              <ArrowRight size={15} />
            </button>
          )}
        </div>
        <div className="border border-line p-4">
          <p className="text-sm font-semibold text-ink">Next step</p>
          <p className="mt-1 text-xs text-muted">
            Install the SDK, make one real tool call, then return to /dashboard
            to see the first-event setup panel.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href="/docs/typescript"
              target="_blank"
              rel="noreferrer"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-semibold text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              View SDK guide <ArrowRight size={13} />
            </a>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-strong px-3 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_-14px_rgba(22,163,74,0.28)] hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Open Overview <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
      {error && (
        <p
          className="mt-5 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
    </section>
  );
}

function UsageChart({ timeline }: { timeline: Analytics["timeline"] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!timeline.length)
    return (
      <div className="grid h-[180px] place-items-center text-sm text-muted">
        No activity in the selected period.
      </div>
    );
  const width = Math.max(820, 48 * timeline.length + 60),
    height = 276,
    left = 48,
    right = 24,
    top = 24,
    bottom = 68,
    plotWidth = width - left - right,
    plotHeight = height - top - bottom;
  const max = Math.max(1, ...timeline.map((day) => day.calls));
  const bandWidth = plotWidth / timeline.length;
  const barWidth = Math.max(16, Math.min(30, bandWidth - 12));
  const x = (index: number) =>
    left + index * bandWidth + (bandWidth - barWidth) / 2;
  const y = (value: number) => top + plotHeight - (value / max) * plotHeight;
  const dateLabel = (value: string) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        });
  };
  const hoveredDay = hoveredIndex === null ? null : timeline[hoveredIndex];
  const tooltipWidth = 176;
  const tooltipHeight = 82;
  const tooltipX =
    hoveredIndex === null
      ? 0
      : Math.max(
          left,
          Math.min(
            x(hoveredIndex) + barWidth / 2 - tooltipWidth / 2,
            width - right - tooltipWidth,
          ),
        );
  const tooltipY =
    hoveredIndex === null
      ? 0
      : Math.max(8, y(timeline[hoveredIndex].calls) - tooltipHeight - 12);
  return (
    <div className="mt-5 overflow-x-auto pb-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="min-w-[820px]"
        role="img"
        aria-label="Observed tool calls per day over the selected period. Hover or focus a bar for events, calls, and errors."
      >
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const value = Math.round(max * fraction);
          const lineY = y(value);
          return (
            <g key={fraction}>
              <line
                x1={left}
                y1={lineY}
                x2={width - right}
                y2={lineY}
                stroke={fraction === 0 ? "#d4d4d8" : "#f4f4f5"}
              />
              <text
                x={left - 9}
                y={lineY + 4}
                textAnchor="end"
                fontSize="10"
                fill="#a1a1aa"
              >
                {value}
              </text>
            </g>
          );
        })}
        <line
          x1={left}
          y1={height - bottom}
          x2={width - right}
          y2={height - bottom}
          stroke="#e4e4e7"
        />
        {timeline.map((day, index) => (
          <rect
            key={day.date}
            x={x(index)}
            y={y(day.calls)}
            width={barWidth}
            height={Math.max(1, height - bottom - y(day.calls))}
            rx="3"
            fill={hoveredIndex === index ? "#15803d" : "#16a34a"}
            tabIndex={0}
            role="img"
            aria-label={`${dateLabel(day.date)}: ${plural(day.events, "event", "events")}, ${plural(day.calls, "call", "calls")}, ${plural(day.errors, "error", "errors")}`}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            onFocus={() => setHoveredIndex(index)}
            onBlur={() => setHoveredIndex(null)}
          />
        ))}
        {timeline.map((day, index) => (
          <text
            key={day.date + "-label"}
            x={x(index) + barWidth / 2}
            y={height - bottom + 18}
            textAnchor="end"
            fontSize="10"
            fill="#71717a"
            transform={`rotate(-45 ${x(index) + barWidth / 2} ${height - bottom + 18})`}
          >
            {dateLabel(day.date)}
          </text>
        ))}
        <text x={left} y={14} fontSize="11" fill="#71717a">
          Daily tool calls
        </text>
        {hoveredDay && hoveredIndex !== null && (
          <g pointerEvents="none">
            <rect
              x={tooltipX}
              y={tooltipY}
              width={tooltipWidth}
              height={tooltipHeight}
              rx="6"
              fill="#18181b"
              opacity="0.97"
            />
            <text x={tooltipX + 12} y={tooltipY + 19} fontSize="11" fontWeight="600" fill="#ffffff">
              {dateLabel(hoveredDay.date)}
            </text>
            <text x={tooltipX + 12} y={tooltipY + 38} fontSize="10" fill="#bbf7d0">
              Events: {fmt(hoveredDay.events)}
            </text>
            <text x={tooltipX + 12} y={tooltipY + 54} fontSize="10" fill="#bbf7d0">
              Calls: {fmt(hoveredDay.calls)}
            </text>
            <text x={tooltipX + 12} y={tooltipY + 70} fontSize="10" fill="#f2c4a8">
              Errors: {fmt(hoveredDay.errors)}
            </text>
          </g>
        )}
      </svg>
      <details className="mt-3 rounded-lg border border-line bg-paper/50">
        <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          View daily values as a table
        </summary>
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[520px] text-left text-xs">
            <caption className="sr-only">Daily observed work, events, calls, and errors for the selected period</caption>
            <thead className="bg-white text-[10px] uppercase tracking-[0.08em] text-faint">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Date</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Work observed</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Events</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Errors</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {timeline.map((day) => (
                <tr key={day.date} className="bg-white/70">
                  <th scope="row" className="px-3 py-2 font-medium text-ink">{dateLabel(day.date)}</th>
                  <td className="px-3 py-2 text-right tabular-nums text-ink">{fmt(day.calls)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(day.events)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted">{fmt(day.errors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function explicitOutcomeTotals(analytics: Analytics) {
  return analytics.outcomes.reduce(
    (total, outcome) => ({
      started: total.started + outcome.started,
      completed: total.completed + outcome.completed,
      failed: total.failed + outcome.failed,
      unresolved: total.unresolved + outcome.unresolved,
    }),
    { started: 0, completed: 0, failed: 0, unresolved: 0 },
  );
}
function metricValue(value: number | null | undefined) {
  return value === null || value === undefined
    ? "N/A"
    : Math.round(value * 100) + "%";
}
function correlationLabel(
  value: Analytics["workflows"][number]["correlation_quality"],
): string {
  if (value === "session_id") return "Linked to session";
  if (value === "transport_generated") return "Linked by transport";
  if (value === "external") return "Linked by server";
  if (value === "issued") return "Linked by TrackMCP";
  if (value === "mixed") return "Mixed evidence";
  return "No session link";
}
function insufficientReason(reason: ToolQualityInsufficientReason) {
  const labels: Record<ToolQualityInsufficientReason, string> = {
    tool_volume: "Minimum " + TOOL_QUALITY_MIN_TOOL_CALLS + " tool calls",
    segment_volume:
      "Minimum " + TOOL_QUALITY_MIN_SEGMENT_CALLS + " segment calls",
    workflow_volume:
      "Minimum " + TOOL_QUALITY_MIN_WORKFLOW_TERMINALS + " terminal workflows",
    catalog_volume:
      "Minimum " + TOOL_QUALITY_MIN_CATALOG_CALLS + " catalog calls",
    missing_grouping: "Required grouping is unavailable",
    uninspectable_result: "Successful result is not inspectable",
    bounded_source_scan: "Source scan is bounded",
  };
  return labels[reason];
}
function insufficientReasons(reasons: ToolQualityInsufficientReason[]) {
  return reasons.map(insufficientReason).join(" · ");
}
