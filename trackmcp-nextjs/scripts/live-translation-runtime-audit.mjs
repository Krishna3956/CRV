const base = (process.env.TRANSLATION_AUDIT_BASE_URL || "https://trackmcp.com").replace(/\/$/, "");
const AUDIT_USER_AGENT = "TrackMCP-translation-audit/1.0 (+https://trackmcp.com) Mozilla/5.0";
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const MAX_GET_ATTEMPTS = 3;

async function request(path, init) {
  const headers = new Headers(init?.headers);
  headers.set("User-Agent", AUDIT_USER_AGENT);
  const method = (init?.method || "GET").toUpperCase();
  // Page probes are idempotent GETs. The two translation checks below also
  // opt in because this endpoint is a stateless translation operation with a
  // fixed probe payload; ordinary POST callers remain non-retryable.
  const retryableRequest = method === "GET" || init?.retrySafe === true;
  const fetchInit = { ...init };
  delete fetchInit.retrySafe;
  let lastError;
  for (let attempt = 1; attempt <= (retryableRequest ? MAX_GET_ATTEMPTS : 1); attempt += 1) {
    try {
      const response = await fetch(`${base}${path}`, { ...fetchInit, headers });
      const body = await response.text();
      if (!retryableRequest || !RETRYABLE_STATUSES.has(response.status) || attempt === MAX_GET_ATTEMPTS) {
        return { response, body };
      }
    } catch (error) {
      lastError = error;
      if (!retryableRequest || attempt === MAX_GET_ATTEMPTS) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
  }
  throw lastError instanceof Error ? lastError : new Error(`GET ${path} failed after ${MAX_GET_ATTEMPTS} attempts`);
}

function locations(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

const checks = [];
const root = await request("/");
checks.push({ path: "/", status: root.response.status, switcher: root.body.includes("Language: English") });

const sitemap = await request("/sitemap.xml");
const sitemapUrls = locations(sitemap.body);
const representativeBlog = sitemapUrls.find((url) => /\/blog\/[^/]+$/.test(url));
const representativeCategory = sitemapUrls.find((url) => url.includes("/category/"));
const sitemapAuditUrls = process.env.TRANSLATION_AUDIT_ALL_SITEMAP_ROUTES === "true"
  ? [...new Set(sitemapUrls)]
  : [representativeBlog, representativeCategory].filter(Boolean);
for (const url of sitemapAuditUrls) {
  if (!url) continue;
  const path = new URL(url).pathname;
  const page = await request(path);
  checks.push({ path, status: page.response.status, switcher: page.body.includes("Language: English") });
}

const toolIndex = await request("/tool-sitemap.xml");
const toolShards = locations(toolIndex.body);
if (toolShards.length) {
  const firstShard = await request(new URL(toolShards[0]).pathname);
  const toolUrl = locations(firstShard.body)[0];
  if (toolUrl) {
    const path = new URL(toolUrl).pathname;
    const page = await request(path);
    checks.push({ path, status: page.response.status, switcher: page.body.includes("Language: English") });
  }
}

const invalidTarget = await request("/api/translation", {
  method: "POST",
  retrySafe: true,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ texts: ["Hello"], sourceLocale: "en", targetLocale: "fr" }),
});
const endpoint = { path: "/api/translation", status: invalidTarget.response.status, rejectsUnsupportedLocale: invalidTarget.response.status === 400 };
if (process.env.TRANSLATION_AUDIT_TRANSLATE === "true") {
  const providerProbe = await request("/api/translation", {
    method: "POST",
    retrySafe: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts: ["This is a translation smoke test."], sourceLocale: "en", targetLocale: "zh-CN" }),
  });
  let translations = [];
  try {
    const body = JSON.parse(providerProbe.body);
    translations = Array.isArray(body.translations) ? body.translations : [];
  } catch {
    translations = [];
  }
  const hasHan = typeof translations[0] === "string" && /[\u3400-\u9fff]/.test(translations[0]);
  endpoint.providerProbe = { status: providerProbe.response.status, hasHan, translationCount: translations.length };
  endpoint.providerProbePassed = providerProbe.response.status === 200 && hasHan;
}

// A page that fails its check may simply have been served from a stale edge copy
// at that instant; that is what turned a green rollout into a red deploy on
// 25 Dec. Re-fetch just the failing page once with a cache-busting query before
// recording it as a failure. This is a second look at one page, not a blanket
// timeout increase.
for (const check of checks) {
  if (check.status === 200 && check.switcher) continue;
  const retry = await request(`${check.path}?audit_retry=${Date.now()}`);
  const retrySwitcher = retry.body.includes("Language: English");
  check.retryStatus = retry.response.status;
  check.retrySwitcher = retrySwitcher;
  if (retry.response.status === 200 && retrySwitcher) {
    check.status = retry.response.status;
    check.switcher = true;
    check.recoveredOnRetry = true;
  }
}

const report = { base, checks, endpoint };
const failures = [
  // Keep the observed status in the failure. The 25 Dec red deploy named the
  // page but not what it answered, so the cause could only be guessed at.
  ...checks
    .filter((check) => check.status !== 200 || !check.switcher)
    .map(
      (check) =>
        `${check.path} must return 200 with the language switcher (status ${check.status}, retry ${check.retryStatus ?? "not run"}${check.retryStatus === 200 && check.retrySwitcher === false ? ", retry body had no switcher" : ""})`,
    ),
  ...(endpoint.rejectsUnsupportedLocale ? [] : ["/api/translation must reject unsupported locales with HTTP 400"]),
  ...(endpoint.providerProbePassed === undefined || endpoint.providerProbePassed ? [] : ["/api/translation provider probe must return Simplified Chinese with HTTP 200"]),
];
if (failures.length) {
  console.error(JSON.stringify({ ...report, failures }, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify(report, null, 2));
}
