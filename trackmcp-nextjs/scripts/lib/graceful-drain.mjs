/* Graceful drain for the standalone Next server.
 *
 * App Runner sends SIGTERM before it replaces an instance and then force-kills
 * it. The standalone server installs no SIGTERM handler, so Node's default
 * terminates the process immediately and every request in flight is dropped -
 * which is what a customer sees as a 502 during a deploy or a scale-down.
 *
 * This stops accepting new connections, closes the idle keep-alive sockets so
 * the load balancer moves on, and waits for the in-flight requests to finish
 * before exiting. The wait is bounded: a hung request must not keep the
 * instance alive past the point where App Runner kills it anyway.
 */

export const DEFAULT_DRAIN_TIMEOUT_MS = 20_000;

/**
 * @param {object} options
 * @param {() => ({ close: (cb?: () => void) => void, closeIdleConnections?: () => void } | null)} options.getServer
 * @param {number} [options.timeoutMs]
 * @param {(code: number) => void} [options.exit]
 * @param {(message: string) => void} [options.log]
 * @returns {{ shutdown: (reason?: string) => Promise<void>, draining: () => boolean }}
 */
export function installGracefulDrain({
  getServer,
  timeoutMs = DEFAULT_DRAIN_TIMEOUT_MS,
  exit = (code) => process.exit(code),
  log = () => {},
}) {
  let draining = false;
  let finished = false;

  const finish = (reason) => {
    if (finished) return;
    finished = true;
    log(`drain complete: ${reason}`);
    exit(0);
  };

  const shutdown = (reason = "SIGTERM") => {
    if (draining) {
      // A second signal means the operator or the platform wants us gone now.
      log("drain interrupted by a second signal");
      finish("second signal");
      return Promise.resolve();
    }
    draining = true;
    log(`drain started: ${reason}`);

    const timer = setTimeout(() => {
      log(`drain deadline reached after ${timeoutMs}ms`);
      finish("deadline");
    }, timeoutMs);
    if (typeof timer.unref === "function") timer.unref();

    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        finish("connections closed");
        resolve();
      };
      try {
        const server = getServer();
        if (!server) {
          clearTimeout(timer);
          finish("no server");
          resolve();
          return;
        }
        // Idle keep-alive sockets would otherwise hold close() open until the
        // client or the load balancer times them out.
        if (typeof server.closeIdleConnections === "function") server.closeIdleConnections();
        server.close(done);
      } catch (error) {
        log(`drain close failed: ${error instanceof Error ? error.message : String(error)}`);
        clearTimeout(timer);
        finish("close failed");
        resolve();
      }
    });
  };

  return { shutdown, draining: () => draining };
}

/**
 * Capture the http.Server the standalone server creates, then install the
 * drain on it. Next's standalone entrypoint builds its own server, so the only
 * hook available without patching Next is createServer itself.
 */
export function captureServer(httpModule) {
  const original = httpModule.createServer;
  const captured = { server: null };
  httpModule.createServer = function patchedCreateServer(...args) {
    const server = original.apply(this, args);
    if (!captured.server) captured.server = server;
    return server;
  };
  return captured;
}
