#!/usr/bin/env python3
"""Top-up fetch of public App Store listing pages for the "adjacent and niche
corners" job (notes 23_niche_regional_adjacent.md, outputs in ../adjacent/).

For every (app id, storefront) it requests https://apps.apple.com/{cc}/app/id{ID}
once, with curl's default user agent, and parses the page's embedded JSON with
the project's existing parser (fetch_appstore_iap.parse): title, subtitle,
seller, in-app purchase names and prices, rating count.

Politeness / caching
  * one request every PAUSE seconds (default 3.5), no parallelism
  * a page already present in the pricing job's cache (HTML_SHARED) or in this
    job's cache (HTML_OWN) is parsed from disk and never refetched
  * 403 / 429 -> wait 60 s and retry once, then skip

Usage:
  python3 adjacent_ios_listing_fetch.py <ids.tsv> <out.jsonl>
    ids.tsv lines:  <key> TAB <apple_id> TAB <comma list of storefronts>
"""
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch_appstore_iap as base  # noqa: E402  (parser only; its fetch() is not used)

HTML_OWN = os.environ.get("ADJ_IOS_HTML", "/tmp/claude-0/s/464126820108/scratchpad/raw/adjacent/ios_pages")
HTML_SHARED = "/tmp/claude-0/s/464126820108/scratchpad/html"
PAUSE = float(os.environ.get("ADJ_PAUSE", "3.5"))


def get(url, dest):
    r = subprocess.run(["curl", "-sS", "-L", "-m", "45", "-o", dest, "-w", "%{http_code}", url],
                       capture_output=True, text=True)
    return (r.stdout or "").strip()


def main():
    ids_file, out_file = sys.argv[1], sys.argv[2]
    os.makedirs(HTML_OWN, exist_ok=True)
    done = set()
    if os.path.exists(out_file):
        for line in open(out_file, encoding="utf-8"):
            try:
                d = json.loads(line)
                done.add((d["id"], d["storefront"]))
            except Exception:
                pass
    with open(out_file, "a", encoding="utf-8") as out:
        for line in open(ids_file, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split("\t")
            key, aid = parts[0], parts[1]
            sfs = (parts[2] if len(parts) > 2 else "us").split(",")
            for sf in sfs:
                if (aid, sf) in done:
                    continue
                name = "%s_%s.html" % (aid, sf)
                own, shared = os.path.join(HTML_OWN, name), os.path.join(HTML_SHARED, name)
                rec = {"key": key, "id": aid, "storefront": sf,
                       "url": "https://apps.apple.com/%s/app/id%s" % (sf, aid)}
                if os.path.exists(own) and os.path.getsize(own) > 50000:
                    path, rec["source"] = own, "own_cache"
                elif os.path.exists(shared) and os.path.getsize(shared) > 50000:
                    path, rec["source"] = shared, "shared_cache"
                else:
                    code = get(rec["url"], own)
                    if code in ("403", "429"):
                        time.sleep(60)
                        code = get(rec["url"], own)
                    rec["http"] = code
                    rec["source"] = "fetched"
                    rec["fetched"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                    time.sleep(PAUSE)
                    if code != "200":
                        rec["error"] = "http %s" % code
                        out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                        out.flush()
                        print(key, sf, code, flush=True)
                        continue
                    path = own
                try:
                    rec.update(base.parse(path))
                except Exception as e:  # noqa: BLE001
                    rec["error"] = "parse: %s" % e
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                out.flush()
                print(key, sf, rec.get("source"), "|", rec.get("title"), "| iap:", len(rec.get("iap") or []),
                      "| ratings:", rec.get("rating_count"), flush=True)


if __name__ == "__main__":
    main()
