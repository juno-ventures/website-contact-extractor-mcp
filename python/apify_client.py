"""Minimal Apify API client (standard library only, Python 3.9+)."""
import csv
import io
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

API_BASE = os.environ.get("APIFY_API_BASE", "https://api.apify.com")


class ApifyError(Exception):
    pass


def run_actor_get_items(actor_id, actor_input, timeout_secs=300, max_total_charge_usd=None, token=None):
    """Run an Actor synchronously and return its default dataset items as a list."""
    token = token or os.environ.get("APIFY_TOKEN")
    if not token:
        raise ApifyError(
            "Missing APIFY_TOKEN. Create a token at https://console.apify.com/settings/integrations "
            "and export APIFY_TOKEN=..."
        )
    params = {"timeout": str(timeout_secs), "format": "json"}
    if max_total_charge_usd is not None:
        params["maxTotalChargeUsd"] = str(max_total_charge_usd)
    url = f"{API_BASE}/v2/acts/{urllib.parse.quote(actor_id, safe='~')}/run-sync-get-dataset-items?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(
        url,
        data=json.dumps(actor_input).encode("utf-8"),
        method="POST",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_secs + 30) as resp:
            body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:500]
        try:
            detail = json.loads(detail).get("error", {}).get("message", detail)
        except ValueError:
            pass
        raise ApifyError(f"Apify API returned HTTP {e.code}: {detail}") from None
    items = json.loads(body)
    if not isinstance(items, list):
        raise ApifyError("Unexpected response: expected a JSON array of dataset items")
    return items


def _cell(value):
    if value is None:
        return ""
    if isinstance(value, list):
        return "; ".join(json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else str(v) for v in value)
    if isinstance(value, dict):
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)


def to_csv(items, columns=None):
    if not columns:
        columns = []
        for it in items:
            for k in it:
                if k not in columns:
                    columns.append(k)
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(columns)
    for it in items:
        w.writerow([_cell(it.get(c)) for c in columns])
    return buf.getvalue()


def split_list(values):
    out = []
    for v in values or []:
        out.extend(s.strip() for s in v.split(",") if s.strip())
    return out


def emit(text, out_path):
    if out_path:
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(text)
    else:
        sys.stdout.write(text)
