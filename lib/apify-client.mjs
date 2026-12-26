// Minimal Apify API client (no dependencies, Node 18+).
// Runs one Actor synchronously and returns its default dataset items.

export const API_BASE = process.env.APIFY_API_BASE || "https://api.apify.com";

export class ApifyError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApifyError";
    this.status = status;
  }
}

/**
 * Run an Actor and return dataset items.
 * Uses POST /v2/acts/{actorId}/run-sync-get-dataset-items.
 * The token is sent in the Authorization header, never in the URL.
 */
export async function runActorGetItems(actorId, input, opts = {}) {
  const token = opts.token || process.env.APIFY_TOKEN;
  if (!token) {
    throw new ApifyError(
      "Missing APIFY_TOKEN. Create a token at https://console.apify.com/settings/integrations and export APIFY_TOKEN=...",
    );
  }
  const timeoutSecs = opts.timeoutSecs ?? 300;
  const url = new URL(`/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items`, API_BASE);
  url.searchParams.set("timeout", String(timeoutSecs));
  url.searchParams.set("format", "json");
  if (opts.maxItems) url.searchParams.set("maxItems", String(opts.maxItems));
  if (opts.maxTotalChargeUsd) url.searchParams.set("maxTotalChargeUsd", String(opts.maxTotalChargeUsd));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), (timeoutSecs + 30) * 1000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw new ApifyError(`Timed out waiting for ${actorId}`);
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 500);
    try {
      const j = JSON.parse(text);
      detail = j.error?.message || detail;
    } catch {}
    throw new ApifyError(`Apify API returned HTTP ${res.status}: ${detail}`, res.status);
  }
  const items = JSON.parse(text);
  if (!Array.isArray(items)) throw new ApifyError("Unexpected response: expected a JSON array of dataset items");
  return items;
}

function cell(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value.map((v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v))).join("; ");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function csvEscape(s) {
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Convert dataset items to CSV. Columns default to the union of keys, in first-seen order. */
export function toCsv(items, columns) {
  const cols = columns && columns.length ? columns : [...new Set(items.flatMap((it) => Object.keys(it)))];
  const lines = [cols.map(csvEscape).join(",")];
  for (const it of items) lines.push(cols.map((c) => csvEscape(cell(it[c]))).join(","));
  return lines.join("\n") + "\n";
}

/** Tiny argv parser: --key value, --key=value, --flag (boolean), repeated --key collects a list. */
export function parseArgs(argv, booleanFlags = []) {
  const out = { _: [] };
  const bools = new Set(booleanFlags);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      out._.push(a);
      continue;
    }
    let key = a.slice(2);
    let value;
    const eq = key.indexOf("=");
    if (eq >= 0) {
      value = key.slice(eq + 1);
      key = key.slice(0, eq);
    } else if (bools.has(key)) {
      value = true;
    } else {
      value = argv[++i];
      if (value === undefined) throw new Error(`--${key} needs a value`);
    }
    if (key in out) out[key] = [].concat(out[key], value);
    else out[key] = value;
  }
  return out;
}

export const list = (v) => (v === undefined ? [] : [].concat(v).flatMap((s) => String(s).split(",")).map((s) => s.trim()).filter(Boolean));
