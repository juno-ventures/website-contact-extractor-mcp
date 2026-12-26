# Website Contact Extractor: CLI and MCP setup

Turn a list of company websites into clean contact data: **business emails, phone numbers, social profile links and website technology signals**. Plain HTTP crawling, no headless browser.

This repo is a small command-line client (Node.js and Python, no dependencies) plus copy-paste MCP configuration for the [`juno-ventures/website-contact-extractor`](https://apify.com/juno-ventures/website-contact-extractor) Actor on Apify.

- Actor: https://apify.com/juno-ventures/website-contact-extractor
- Ready-made public task (B2B emails and socials): https://apify.com/juno-ventures/website-contact-extractor/examples/b2b-website-emails-and-socials

## What it finds

- **Emails** from `mailto:` links, page text, schema.org JSON-LD, Cloudflare-protected and obfuscated addresses, with placeholders filtered out.
- **Phone numbers** from `tel:` links, schema.org data and formatted text.
- **Social profiles**: LinkedIn, X/Twitter, Facebook, Instagram, YouTube, TikTok, GitHub, Pinterest, WhatsApp, Telegram, Threads, Discord.
- **Technologies**: WordPress, Shopify, Wix, Webflow, HubSpot, Google Tag Manager, Meta Pixel, Next.js, Cloudflare and more.
- It follows contact, about, imprint, team and support pages on the same site, honours `robots.txt` by default, and returns one row per website, including unreachable ones.

## Quick start

You need an Apify account and API token ([Console > Settings > Integrations](https://console.apify.com/settings/integrations)). The Actor is pay per site returned; see its pricing tab.

```bash
git clone https://github.com/juno-ventures/website-contact-extractor-mcp.git
cd website-contact-extractor-mcp
export APIFY_TOKEN=your_token

# Node.js 18+
node bin/contact-extract.mjs apify.com yoast.com --format csv --out contacts.csv
node bin/contact-extract.mjs --file examples/websites.txt --only-with-emails --max-pages 6

# Python 3.9+
python3 python/contact_extract.py apify.com --max-pages 2
```

Run `node bin/contact-extract.mjs --help` for all options. `--dry-run` prints the Actor input without calling Apify, and `--max-charge-usd` caps spend per run.

## Output

```json
{
  "domain": "apify.com",
  "status": "ok",
  "emails": ["events@apify.com", "hello@apify.com", "outreach@apify.com", "support@apify.com"],
  "emailCount": 4,
  "socials": { "linkedin": ["https://linkedin.com/company/apify"] },
  "technologies": ["Google Tag Manager", "HubSpot"]
}
```

`status` is one of `ok`, `http_error`, `error` or `skipped_robots`.

## Use it from an AI agent (MCP)

The Actor is exposed as a tool by the hosted [Apify MCP server](https://docs.apify.com/mcp). Pin it with the `tools` query parameter so the agent sees this Actor as its own tool, named `juno-ventures--website-contact-extractor`, plus the run and dataset tools it needs to read results.

**Remote server (Claude, Claude Desktop, Cursor, Windsurf, VS Code and other clients that support Streamable HTTP).** OAuth opens a browser sign-in on first connect:

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=juno-ventures/website-contact-extractor"
    }
  }
}
```

Or pass your Apify API token instead of OAuth:

```json
{
  "mcpServers": {
    "apify": {
      "url": "https://mcp.apify.com?tools=juno-ventures/website-contact-extractor",
      "headers": {
        "Authorization": "Bearer <APIFY_TOKEN>"
      }
    }
  }
}
```

**Local stdio server** (clients without remote MCP support):

```json
{
  "mcpServers": {
    "apify": {
      "command": "npx",
      "args": ["-y", "@apify/actors-mcp-server", "--tools", "juno-ventures/website-contact-extractor"],
      "env": {
        "APIFY_TOKEN": "<APIFY_TOKEN>"
      }
    }
  }
}
```

Then ask, for example: *"Find contact emails and LinkedIn pages for apify.com and yoast.com."*

Notes, checked against the Apify MCP server on 26 Dec 2026:

- Running Actors always needs authentication (OAuth or a token). Without it the server only offers Store and docs search.
- The older `?actors=juno-ventures/website-contact-extractor` parameter still works and is merged into `tools`, but `tools` is the documented form.
- To load several Actors, comma-separate them: `?tools=juno-ventures/ats-jobs-scraper,juno-ventures/website-contact-extractor`.


## Responsible use

Collect only business contact details that organisations publish themselves, honour `robots.txt` (the default), and follow the privacy and anti-spam laws that apply where you and your contacts are, such as POPIA and GDPR. Don't use the results for unsolicited bulk messaging.

## Development

```bash
npm test
```

The tests run the CLI against a local mock of the Apify API, so they need no token.

## License

MIT
