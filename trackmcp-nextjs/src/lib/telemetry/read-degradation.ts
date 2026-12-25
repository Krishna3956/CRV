export type ReadError = { code?: string | null; message?: string | null; details?: string | null; hint?: string | null } | null | undefined;

// A read that returns nothing because the workspace's schema does not have the
// object yet is a known, handled degradation: the feature is not present, and an
// empty result is the honest answer.
//
// A read that fails for any other reason - a timeout, a reset connection, a 5xx
// from the pooler - is NOT that. We do not know what the data is, and carrying on
// turns an unknown into a smaller number that looks authoritative. That is the
// distinction this module exists to draw.
const HANDLED_SCHEMA_CODES = new Set(["42P01", "42703", "PGRST204", "PGRST205"]);
const HANDLED_SCHEMA_MESSAGES = ["does not exist", "schema cache", "could not find the table", "could not find the column"];

export function isHandledSchemaMismatch(error: ReadError): boolean {
  if (!error) return false;
  const code = (error.code ?? "").trim().toUpperCase();
  if (HANDLED_SCHEMA_CODES.has(code)) return true;
  const message = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  return HANDLED_SCHEMA_MESSAGES.some((needle) => message.includes(needle));
}

export function degradedRead(error: ReadError, name: string): string | null {
  if (!error || isHandledSchemaMismatch(error)) return null;
  return name;
}

export function collectDegradedReads(entries: Array<[string, ReadError]>): string[] {
  return entries.map(([name, error]) => degradedRead(error, name)).filter((name): name is string => name !== null);
}
