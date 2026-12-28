/* Runs the Next standalone server with a graceful SIGTERM drain.
 *
 * `node .next/standalone/server.js` exits on SIGTERM without draining, so a
 * deploy or a scale-down drops every in-flight request. This wraps the same
 * server: capture the http.Server it creates, then on SIGTERM stop accepting,
 * close idle sockets, and let in-flight requests finish within a bounded
 * window before exiting.
 */
import http from "node:http";
import { createRequire } from "node:module";
import { access } from "node:fs/promises";
import path from "node:path";
import { writeSync } from "node:fs";
import { captureServer, installGracefulDrain } from "./lib/graceful-drain.mjs";

/* Two layouts, one wrapper. A local `next start` keeps the server under
   .next/standalone; the container copies that directory to the working
   directory, so the server sits at ./server.js. Look for both rather than
   assuming one - getting this wrong exits 1 and the container never serves. */
const distDir = process.env.NEXT_DIST_DIR || ".next";
const serverCandidates = [
  path.resolve(process.cwd(), distDir, "standalone", "server.js"),
  path.resolve(process.cwd(), "server.js"),
];
let serverPath = null;
for (const candidate of serverCandidates) {
  try {
    await access(candidate);
    serverPath = candidate;
    break;
  } catch {
    // try the next layout
  }
}
const drainTimeoutMs = Number.parseInt(process.env.TRACKMCP_DRAIN_TIMEOUT_MS || "", 10) || 20_000;

// writeSync, not console.log: a buffered line does not reach the platform log
// if the process is killed during the drain.
const log = (message) => {
  try {
    writeSync(1, `[drain] ${message}\n`);
  } catch {
    // Logging must never be the reason a drain fails.
  }
};

if (!serverPath) {
  console.error(`Standalone server not found at any of: ${serverCandidates.join(", ")}. Run npm run build first.`);
  process.exit(1);
}

/* @next/env loads .env files for local runs. The container gets its environment
   from the platform, and @next/env is not guaranteed inside the standalone
   bundle, so a missing module must not stop the server from starting. */
try {
  const nextEnv = await import("@next/env");
  nextEnv.default?.loadEnvConfig?.(process.cwd());
} catch {
  // no .env loading available; the environment is already set
}

process.env.HOSTNAME = process.env.HOSTNAME || "0.0.0.0";
process.env.PORT = process.env.PORT || "3000";
process.env.NODE_ENV = process.env.NODE_ENV || "production";

const captured = captureServer(http);

const drain = installGracefulDrain({
  getServer: () => captured.server,
  timeoutMs: drainTimeoutMs,
  exit: (code) => process.exit(code),
  log,
});

process.on("SIGTERM", () => {
  if (!captured.server) {
    log("SIGTERM before the server was created; exiting");
    process.exit(0);
  }
  void drain.shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  if (!captured.server) process.exit(0);
  void drain.shutdown("SIGINT");
});

// The standalone entrypoint is CommonJS.
const require = createRequire(import.meta.url);
require(serverPath);
