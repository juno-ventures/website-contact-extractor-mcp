import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildInput } from "../bin/contact-extract.mjs";
import { parseArgs, toCsv } from "../lib/apify-client.mjs";
import { startMock } from "./mock.mjs";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("../bin/contact-extract.mjs", import.meta.url));
const BOOLS = ["only-with-emails", "no-phones", "no-socials", "no-tech", "ignore-robots", "dry-run", "help", "h"];

test("buildInput maps flags and reads --file", () => {
  const dir = mkdtempSync(join(tmpdir(), "contact-"));
  const file = join(dir, "sites.txt");
  writeFileSync(file, "yoast.com\n# comment\n\napify.com\n");
  const args = parseArgs(["apify.com", "--file", file, "--max-pages", "6", "--only-with-emails", "--no-tech"], BOOLS);
  assert.deepEqual(buildInput(args), { websites: ["apify.com", "yoast.com"], maxPagesPerSite: 6, onlyWithEmails: true, detectTech: false });
});

test("buildInput rejects empty input", () => {
  assert.throws(() => buildInput(parseArgs([], BOOLS)), /at least one website/);
});

test("toCsv serialises nested socials", () => {
  const csv = toCsv([{ domain: "a.com", socials: { linkedin: ["x"] } }], ["domain", "socials"]);
  assert.equal(csv, 'domain,socials\na.com,"{""linkedin"":[""x""]}"\n');
});

test("CLI calls the Actor endpoint with a bearer token", async () => {
  const mock = await startMock([{ domain: "apify.com", status: "ok", emails: ["hello@apify.com"], emailCount: 1 }]);
  try {
    const { stdout, stderr } = await run(process.execPath, [CLI, "apify.com", "--format", "csv"], {
      env: { ...process.env, APIFY_TOKEN: "test-token", APIFY_API_BASE: mock.base },
    });
    assert.match(mock.seen.url, /^\/v2\/acts\/juno-ventures~website-contact-extractor\/run-sync-get-dataset-items\?/);
    assert.equal(mock.seen.auth, "Bearer test-token");
    assert.deepEqual(mock.seen.body, { websites: ["apify.com"] });
    assert.match(stdout, /apify.com,ok,,hello@apify.com,1/);
    assert.match(stderr, /1 sites, 1 with at least one email/);
  } finally {
    mock.server.close();
  }
});

test("CLI fails clearly without a token", async () => {
  const env = { ...process.env };
  delete env.APIFY_TOKEN;
  await assert.rejects(run(process.execPath, [CLI, "apify.com"], { env }), /Missing APIFY_TOKEN/);
});
