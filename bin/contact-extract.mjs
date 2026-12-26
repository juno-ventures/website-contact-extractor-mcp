#!/usr/bin/env node
import { fileURLToPath } from "node:url";
// contact-extract: business emails, phones, social profiles and tech signals from company websites
// through the juno-ventures/website-contact-extractor Actor on Apify.
import { writeFileSync, readFileSync } from "node:fs";
import { runActorGetItems, toCsv, parseArgs, list, ApifyError } from "../lib/apify-client.mjs";

export const ACTOR_ID = "juno-ventures~website-contact-extractor";

const HELP = `contact-extract - emails, phones, social profiles and tech signals from company websites

Usage:
  contact-extract <website> [<website> ...] [options]
  contact-extract --file sites.txt [options]

Options:
  --file <path>            Read websites from a file, one per line (# comments allowed)
  --max-pages <n>          Pages to check per site, including the homepage (default 4)
  --only-with-emails       Drop sites where no email was found
  --no-phones              Skip phone numbers
  --no-socials             Skip social profile links
  --no-tech                Skip technology detection
  --ignore-robots          Do not honour robots.txt (use responsibly)
  --concurrency <n>        Sites fetched in parallel (default 5)
  --format <json|csv>      Output format (default json)
  --out <file>             Write to a file instead of stdout
  --max-charge-usd <n>     Stop charging after this many USD (Apify maxTotalChargeUsd)
  --timeout <secs>         Max seconds to wait for the run (default 300)
  --dry-run                Print the Actor input JSON and exit without calling Apify
  -h, --help               Show this help

Environment:
  APIFY_TOKEN              Your Apify API token (required unless --dry-run)

Examples:
  contact-extract apify.com yoast.com --format csv --out contacts.csv
  contact-extract --file leads.txt --only-with-emails --max-pages 6
`;

const BOOLS = ["only-with-emails", "no-phones", "no-socials", "no-tech", "ignore-robots", "dry-run", "help", "h"];

function int(v, name) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${name} must be a non-negative integer`);
  return n;
}

export function buildInput(args) {
  let websites = [...args._, ...list(args.website)];
  if (args.file) {
    const fromFile = readFileSync(String(args.file), "utf8")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("#"));
    websites = websites.concat(fromFile);
  }
  websites = [...new Set(websites)];
  if (!websites.length) throw new Error("Give at least one website, or --file. See --help.");
  const input = { websites };
  if (args["max-pages"] !== undefined) input.maxPagesPerSite = int(args["max-pages"], "--max-pages");
  if (args["only-with-emails"]) input.onlyWithEmails = true;
  if (args["no-phones"]) input.includePhones = false;
  if (args["no-socials"]) input.includeSocials = false;
  if (args["no-tech"]) input.detectTech = false;
  if (args["ignore-robots"]) input.respectRobotsTxt = false;
  if (args.concurrency !== undefined) input.maxConcurrency = int(args.concurrency, "--concurrency");
  return input;
}

export const CSV_COLUMNS = ["domain", "status", "title", "emails", "emailCount", "phones", "socials", "technologies", "website"];

async function main() {
  const args = parseArgs(process.argv.slice(2), BOOLS);
  if (args.help || args.h || process.argv.length <= 2) {
    process.stdout.write(HELP);
    return;
  }
  const input = buildInput(args);
  if (args["dry-run"]) {
    process.stdout.write(JSON.stringify({ actorId: ACTOR_ID, input }, null, 2) + "\n");
    return;
  }
  const format = args.format || "json";
  if (!["json", "csv"].includes(format)) throw new Error("--format must be json or csv");
  const items = await runActorGetItems(ACTOR_ID, input, {
    timeoutSecs: args.timeout ? int(args.timeout, "--timeout") : 300,
    maxTotalChargeUsd: args["max-charge-usd"] ? Number(args["max-charge-usd"]) : undefined,
  });
  const text = format === "csv" ? toCsv(items, CSV_COLUMNS) : JSON.stringify(items, null, 2) + "\n";
  if (args.out) writeFileSync(String(args.out), text);
  else process.stdout.write(text);
  const withEmail = items.filter((it) => (it.emailCount ?? (it.emails || []).length) > 0).length;
  process.stderr.write(`${items.length} sites, ${withEmail} with at least one email\n`);
}

import { realpathSync } from "node:fs";

// Only run when executed directly, so tests can import buildInput.
const isMain = (() => {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) main().catch((err) => {
  process.stderr.write(`error: ${err.message}\n`);
  process.exit(1);
});
