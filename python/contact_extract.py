#!/usr/bin/env python3
"""contact_extract.py - emails, phones, social profiles and tech signals from company websites via Apify."""
import argparse
import json
import sys

from apify_client import ApifyError, emit, run_actor_get_items, to_csv

ACTOR_ID = "juno-ventures~website-contact-extractor"
CSV_COLUMNS = ["domain", "status", "title", "emails", "emailCount", "phones", "socials", "technologies", "website"]


def read_lines(path):
    with open(path, encoding="utf-8") as f:
        return [s.strip() for s in f if s.strip() and not s.strip().startswith("#")]


def build_input(a):
    sites = list(a.websites) + (read_lines(a.file) if a.file else [])
    sites = list(dict.fromkeys(sites))
    if not sites:
        raise SystemExit("Give at least one website, or --file. See --help.")
    inp = {"websites": sites}
    if a.max_pages is not None:
        inp["maxPagesPerSite"] = a.max_pages
    if a.only_with_emails:
        inp["onlyWithEmails"] = True
    if a.no_phones:
        inp["includePhones"] = False
    if a.no_socials:
        inp["includeSocials"] = False
    if a.no_tech:
        inp["detectTech"] = False
    if a.ignore_robots:
        inp["respectRobotsTxt"] = False
    if a.concurrency is not None:
        inp["maxConcurrency"] = a.concurrency
    return inp


def main(argv=None):
    p = argparse.ArgumentParser(description="Emails, phones, social profiles and tech signals from company websites.")
    p.add_argument("websites", nargs="*")
    p.add_argument("--file", help="file with one website per line")
    p.add_argument("--max-pages", type=int)
    p.add_argument("--only-with-emails", action="store_true")
    p.add_argument("--no-phones", action="store_true")
    p.add_argument("--no-socials", action="store_true")
    p.add_argument("--no-tech", action="store_true")
    p.add_argument("--ignore-robots", action="store_true", help="do not honour robots.txt")
    p.add_argument("--concurrency", type=int)
    p.add_argument("--format", choices=["json", "csv"], default="json")
    p.add_argument("--out")
    p.add_argument("--max-charge-usd", type=float)
    p.add_argument("--timeout", type=int, default=300)
    p.add_argument("--dry-run", action="store_true", help="print the Actor input and exit")
    a = p.parse_args(argv)
    inp = build_input(a)
    if a.dry_run:
        print(json.dumps({"actorId": ACTOR_ID, "input": inp}, indent=2))
        return 0
    try:
        items = run_actor_get_items(ACTOR_ID, inp, a.timeout, a.max_charge_usd)
    except ApifyError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    emit(to_csv(items, CSV_COLUMNS) if a.format == "csv" else json.dumps(items, indent=2, ensure_ascii=False) + "\n", a.out)
    print(f"{len(items)} sites", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
