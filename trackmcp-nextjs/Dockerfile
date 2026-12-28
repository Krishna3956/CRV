# syntax=docker/dockerfile:1

# ---- deps: install production-capable node_modules ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder: build the Next.js standalone server ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_* values are inlined into the client bundle at build time,
# so they must be provided as build args (not just runtime env).
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY
ARG NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ARG NEXT_PUBLIC_POSTHOG_HOST
ARG NEXT_PUBLIC_TRANSLATION_ORIGIN
ARG NEXT_PUBLIC_LOCAL_DASHBOARD_BYPASS
ARG TRACKMCP_RELEASE_SHA
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY=$NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY
ENV NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST
ENV NEXT_PUBLIC_TRANSLATION_ORIGIN=$NEXT_PUBLIC_TRANSLATION_ORIGIN
ENV NEXT_PUBLIC_LOCAL_DASHBOARD_BYPASS=$NEXT_PUBLIC_LOCAL_DASHBOARD_BYPASS
ENV TRACKMCP_RELEASE_SHA=$TRACKMCP_RELEASE_SHA
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ---- runner: minimal image that runs the standalone server ----
# The runner is glibc, not musl. The app segfaults (exit 139) roughly every
# 5-15 minutes on the Alpine runner, at both heap ceilings, across two images,
# with no native application module and no V8 abort message. musl gives worker
# threads a 128KB stack where glibc gives 8MB, and a blown stack is SIGSEGV
# with no JavaScript error - which is exactly the signature. The builder stays
# on Alpine: this change should move one variable, the runtime libc.
FROM node:22-slim AS runner
WORKDIR /app
ARG TRACKMCP_RELEASE_SHA
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV HOSTNAME=0.0.0.0
# Derived Founder OS read models are populated by the bounded refresh worker.
# Keep enqueueing enabled in the production runner; the worker remains
# service-role-only and fails closed when its queue is unavailable.
ENV TRACKMCP_ENABLE_REFRESH_JOBS=true
ENV TRACKMCP_RELEASE_SHA=$TRACKMCP_RELEASE_SHA

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

# Standalone server + traced node_modules
COPY --from=builder /app/.next/standalone ./
# Static assets and public files are NOT bundled into standalone by default
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Preloaded so every request logs one line with method, route, status and the
# memory it allocated. The Next proxy matcher never sees /api/**, so this runs
# one layer lower, at the http server.
COPY --from=builder /app/request-log.mjs ./request-log.mjs
# The SIGTERM drain wrapper. Without these two files in the image the CMD below
# cannot start the server at all, so they are copied before the CMD that names
# them and the contract test asserts both.
COPY --from=builder /app/scripts/start-standalone-drained.mjs ./scripts/start-standalone-drained.mjs
COPY --from=builder /app/scripts/lib/graceful-drain.mjs ./scripts/lib/graceful-drain.mjs

# Next.js ISR writes its prerender cache and segment data under .next at runtime.
# The standalone output is copied as root, so the non-root runtime user cannot
# write to it -> "EACCES: permission denied, mkdir '/app/.next/cache'" spam and
# every page re-renders on each request. Make .next writable by the nextjs user.
RUN mkdir -p /app/.next/cache && chown -R nextjs:nodejs /app/.next

USER nextjs
EXPOSE 8080
# Force bind to 0.0.0.0: container runtimes auto-set HOSTNAME to the container's
# own hostname, which would override the ENV above and make Next bind the wrong
# interface (App Runner health checks then fail). Setting it inline wins.
# The drain wrapper, not server.js directly: it captures the http server and
# drains in-flight requests on SIGTERM. --report-on-fatalerror, the report
# directory and the request log stay, because the V8 crash reports depend on them.
# `exec` matters: the shell form makes sh PID 1, and sh does not forward SIGTERM
# to its child, so the drain never saw the signal - a deploy replaced instances
# running this wrapper and the log carried no [drain] line at all. With exec,
# node is PID 1 and receives the platform's SIGTERM itself.
CMD ["sh", "-c", "mkdir -p /tmp/reports && HOSTNAME=0.0.0.0 PORT=${PORT:-8080} exec node --report-on-fatalerror --report-directory=/tmp/reports --import ./request-log.mjs scripts/start-standalone-drained.mjs"]
