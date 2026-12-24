// Counts on the public directory and tool pages must read the same for every
// visitor: 181,369 rather than the Indian 1,81,369 grouping or a locale
// separator. Intl with a fixed locale keeps server and client output identical.
const countFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatCount(value: number): string {
  return Number.isFinite(value) ? countFormatter.format(value) : "0";
}

export function formatDecimal(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "0";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
