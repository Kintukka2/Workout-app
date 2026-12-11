#!/usr/bin/env python3
"""Fetch public App Store listing pages (apps.apple.com/<storefront>/app/id<ID>) and
extract the "In-App Purchases" annotation (names + prices), seller, title, subtitle,
up-front price and latest version date from the JSON embedded in the page.

Only the public listing page is requested (no iTunes Search / Lookup API calls).

Usage:
  python3 fetch_appstore_iap.py <ids.tsv> <out.jsonl> <html_dir> [storefronts]
    ids.tsv      : lines of "<key>\t<apple_id>"
    storefronts  : comma list, default "us"
"""
import json
import os
import re
import subprocess
import sys
import time

PAUSE = float(os.environ.get("APPSTORE_PAUSE", "4"))
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Safari/605.1.15")


def fetch(url, dest):
    r = subprocess.run(
        ["curl", "-sS", "-L", "-m", "45", "-A", UA, "-o", dest,
         "-w", "%{http_code} %{url_effective}", url],
        capture_output=True, text=True)
    out = (r.stdout or "").strip().split(" ", 1)
    code = out[0] if out else ""
    eff = out[1] if len(out) > 1 else ""
    return code, eff, (r.stderr or "").strip()


def walk(o, found):
    if isinstance(o, dict):
        k = o.get("$kind")
        if k == "Annotation":
            found.setdefault("annotations", []).append(o)
        for v in o.values():
            walk(v, found)
    elif isinstance(o, list):
        for v in o:
            walk(v, found)


def find_first(o, key):
    if isinstance(o, dict):
        if key in o and o[key] not in (None, "", [], {}):
            return o[key]
        for v in o.values():
            r = find_first(v, key)
            if r is not None:
                return r
    elif isinstance(o, list):
        for v in o:
            r = find_first(v, key)
            if r is not None:
                return r
    return None


def parse(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    res = {}
    t = re.search(r"<title>([^<]*)</title>", s)
    res["html_title"] = t.group(1).replace("‎", "").strip() if t else None
    m = re.search(
        r'<script type="application/json" id="serialized-server-data">(.*?)</script>',
        s, re.S)
    if not m:
        res["error"] = "no serialized-server-data"
        return res
    try:
        d = json.loads(m.group(1))
    except Exception as e:  # noqa
        res["error"] = "json: %s" % e
        return res
    try:
        dd = d["data"][0]["data"]
    except Exception:
        dd = d.get("data") if isinstance(d, dict) else d
    if isinstance(dd, dict):
        res["title"] = dd.get("title")
        lock = dd.get("lockup") or {}
        res["subtitle"] = lock.get("subtitle")
        res["bundle_id"] = lock.get("bundleId")
        res["rating"] = lock.get("rating")
        res["canonical_url"] = dd.get("canonicalURL")
        dev = dd.get("developerAction") or {}
        res["developer"] = dev.get("title")
        # offer / price
        offer = find_first(lock, "priceFormatted")
        res["price_formatted"] = offer
        res["price"] = find_first(lock, "price")
    found = {}
    walk(d, found)
    for a in found.get("annotations", []):
        title = a.get("title")
        if title in ("In-App Purchases",):
            items = []
            for it in a.get("items", []):
                if it.get("$kind") == "textPair":
                    items.append([it.get("leadingText"), it.get("trailingText")])
            res["iap_summary"] = a.get("summary")
            res["iap"] = items
        elif title in ("Seller", "Provider"):
            res["seller"] = a.get("summary")
        elif title == "Category":
            res["category"] = a.get("summary")
        elif title == "Copyright":
            res["copyright"] = a.get("summary")
    # latest version date (best effort)
    mv = re.search(r'"versionHistory".*?"releaseDate":"([^"]+)"', s)
    if not mv:
        mv = re.search(r'<time[^>]*datetime="([^"]+)"', s)
    res["latest_release"] = mv.group(1) if mv else None
    mr = re.search(r'"ratingCount":(\d+)', s)
    res["rating_count"] = int(mr.group(1)) if mr else None
    return res


def main():
    ids_file, out_file, html_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    sfs = (sys.argv[4] if len(sys.argv) > 4 else "us").split(",")
    os.makedirs(html_dir, exist_ok=True)
    rows = []
    for line in open(ids_file, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, aid = line.split("\t")[:2]
        rows.append((key, aid))
    with open(out_file, "a", encoding="utf-8") as out:
        for key, aid in rows:
            for sf in sfs:
                url = "https://apps.apple.com/%s/app/id%s" % (sf, aid)
                dest = os.path.join(html_dir, "%s_%s.html" % (aid, sf))
                code, eff, err = fetch(url, dest)
                tries = 0
                while code in ("429", "000", "503") and tries < 4:
                    # rate limited: back off politely and retry
                    tries += 1
                    time.sleep(45 * tries)
                    code, eff, err = fetch(url, dest)
                rec = {"key": key, "id": aid, "storefront": sf, "http": code,
                       "url": eff or url,
                       "fetched": time.strftime("%Y-%m-%d", time.gmtime())}
                if code == "200":
                    rec.update(parse(dest))
                else:
                    rec["error"] = err or ("http %s" % code)
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                out.flush()
                print(key, sf, code, rec.get("title"), "|", rec.get("developer"),
                      "| iap:", len(rec.get("iap") or []), flush=True)
                time.sleep(PAUSE)


if __name__ == "__main__":
    main()
