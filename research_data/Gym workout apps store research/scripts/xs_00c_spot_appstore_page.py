#!/usr/bin/env python3
"""Fetch App Store listing pages (https://apps.apple.com/{cc}/app/id{id}) and print links that identify the publisher.
Usage: spot_appstore_page.py <cache_dir> <cc> <id> [<id> ...]   One request every 2 s; cached."""
import os, re, sys, time, html
import requests
cache, cc, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
s = requests.Session(); s.headers["User-Agent"] = "Mozilla/5.0 (compatible; store-research-script/1.0)"
for i in ids:
    fn = os.path.join(cache, f"{cc}_app_id{i}.html")
    if not os.path.exists(fn):
        r = s.get(f"https://apps.apple.com/{cc}/app/id{i}", timeout=60)
        if r.status_code in (403, 429):
            print("back-off 60 s", r.status_code); time.sleep(60); r = s.get(f"https://apps.apple.com/{cc}/app/id{i}", timeout=60)
        open(fn, "w", encoding="utf-8").write(f"<!-- http {r.status_code} fetched {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} -->\n" + r.text)
        time.sleep(2)
    t = open(fn, encoding="utf-8").read()
    status = re.search(r"<!-- http (\d+)", t).group(1)
    title = re.search(r"<title[^>]*>([^<]*)</title>", t)
    urls = sorted(set(u for u in re.findall(r'https?://[A-Za-z0-9._~:/?#\[\]@!$&\'()*+,;=%-]+', html.unescape(t)) if not re.search(r"apple\.com|mzstatic|w3\.org|schema\.org|itunes|icloud", u)))
    print(f"id{i} [{cc}] http={status} title={html.unescape(title.group(1)).strip()[:90] if title else None} bytes={len(t)}")
    for u in urls[:25]:
        print("     ", u[:140])
