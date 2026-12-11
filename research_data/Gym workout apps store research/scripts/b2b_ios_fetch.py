#!/usr/bin/env python3
"""b2b_ios_fetch.py - App Store fetches for the gym-chain / coaching-platform (B2B2C) research job.

Only documented public endpoints are used (no iTunes Search API):
  lookup   https://itunes.apple.com/lookup?id=<ids>&country=<cc>                      (app metadata per storefront)
  dev      https://itunes.apple.com/lookup?id=<artistId>&entity=software&limit=200     (apps of one developer; 200 cap)
  reviews  https://itunes.apple.com/<cc>/rss/customerreviews/page=<n>/id=<id>/sortby=mostrecent/json
  listing  https://apps.apple.com/<cc>/app/id<id>                                      (embedded JSON: subtitle, IAP)

Usage:
  python3 b2b_ios_fetch.py lookup  <ids.txt> <cc[,cc..]>
  python3 b2b_ios_fetch.py dev     <artist_ids.txt> <cc>
  python3 b2b_ios_fetch.py reviews <ids.txt> <cc> <pages>
  python3 b2b_ios_fetch.py listing <ids.txt> <cc>
Files hold one id per line (text after a tab or '#' is ignored).

Raw responses are cached under <scratchpad>/raw/b2b/ (outside the repo); a cached file is never refetched.
Reviews are cached WITHOUT author names or author URIs (dropped before the file is written).
Politeness: one request at a time, PAUSE seconds between requests (default 1.2), 60 s back-off on 403/429.
"""
import json
import os
import subprocess
import sys
import time

RAW = os.environ.get("B2B_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/b2b")
PAUSE = float(os.environ.get("B2B_PAUSE", "1.2"))


def read_ids(path):
    out = []
    for line in open(path, encoding="utf-8"):
        line = line.split("#")[0].strip()
        if line:
            out.append(line.split("\t")[0].strip())
    return out


def curl(url, dest):
    """Fetch url to dest with the default curl user agent. Returns the HTTP status code (str)."""
    for attempt in range(3):
        r = subprocess.run(["curl", "-sS", "-L", "-m", "45", "-o", dest + ".tmp", "-w", "%{http_code}", url],
                           capture_output=True, text=True)
        code = (r.stdout or "").strip()
        if code in ("403", "429"):
            print("  back-off 60 s on", code, url, flush=True)
            time.sleep(60)
            continue
        if code == "200":
            os.replace(dest + ".tmp", dest)
        elif os.path.exists(dest + ".tmp"):
            os.remove(dest + ".tmp")
        time.sleep(PAUSE)
        return code
    return code


def do_lookup(ids, ccs):
    d = os.path.join(RAW, "ios_lookup")
    os.makedirs(d, exist_ok=True)
    for cc in ccs:
        for i in range(0, len(ids), 40):
            chunk = ids[i:i + 40]
            dest = os.path.join(d, "lookup_%s_%s_%d.json" % (cc, chunk[0], len(chunk)))
            if os.path.exists(dest):
                continue
            code = curl("https://itunes.apple.com/lookup?id=%s&country=%s" % (",".join(chunk), cc), dest)
            print("lookup", cc, len(chunk), "ids ->", code, flush=True)


def do_dev(ids, cc):
    d = os.path.join(RAW, "ios_dev")
    os.makedirs(d, exist_ok=True)
    for a in ids:
        dest = os.path.join(d, "dev_%s_%s.json" % (a, cc))
        if not os.path.exists(dest):
            code = curl("https://itunes.apple.com/lookup?id=%s&entity=software&limit=200&country=%s" % (a, cc), dest)
            if code != "200":
                print("dev", a, cc, "->", code, flush=True)
                continue
        try:
            res = json.load(open(dest, encoding="utf-8")).get("results", [])
        except Exception as e:  # noqa
            print("dev", a, "unreadable", e)
            continue
        apps = [r for r in res if r.get("wrapperType") == "software"]
        name = next((r.get("artistName") for r in res if r.get("wrapperType") == "artist"), "")
        hf = sum(1 for r in apps if r.get("primaryGenreName") == "Health & Fitness")
        print("dev %s %s | %s | apps=%d (H&F %d)%s" % (a, cc, name, len(apps), hf, " [200 cap]" if len(apps) >= 200 else ""), flush=True)


def do_reviews(ids, cc, pages):
    d = os.path.join(RAW, "ios_reviews")
    os.makedirs(d, exist_ok=True)
    for a in ids:
        for p in range(1, pages + 1):
            dest = os.path.join(d, "rev_%s_%s_p%d.json" % (a, cc, p))
            if os.path.exists(dest):
                continue
            tmp = dest + ".raw"
            code = curl("https://itunes.apple.com/%s/rss/customerreviews/page=%d/id=%s/sortby=mostrecent/json" % (cc, p, a), tmp)
            if code != "200":
                print("reviews", a, cc, p, "->", code, flush=True)
                break
            try:
                feed = json.load(open(tmp, encoding="utf-8")).get("feed", {})
            except Exception:
                feed = {}
            os.remove(tmp)
            entries = feed.get("entry", [])
            if isinstance(entries, dict):
                entries = [entries]
            out = []
            for e in entries:
                if "im:rating" not in e:
                    continue
                out.append({  # no author name / uri is kept
                    "rating": int(e["im:rating"]["label"]),
                    "title": e.get("title", {}).get("label", ""),
                    "text": e.get("content", {}).get("label", ""),
                    "version": e.get("im:version", {}).get("label", ""),
                    "updated": e.get("updated", {}).get("label", ""),
                    "votes": e.get("im:voteCount", {}).get("label", ""),
                })
            json.dump({"app_id": a, "country": cc, "page": p, "reviews": out}, open(dest, "w", encoding="utf-8"), ensure_ascii=False)
            print("reviews", a, cc, "page", p, len(out), flush=True)
            if len(out) < 50:
                break


def do_listing(ids, cc):
    d = os.path.join(RAW, "ios_listing")
    os.makedirs(d, exist_ok=True)
    for a in ids:
        dest = os.path.join(d, "%s_%s.html" % (a, cc))
        if os.path.exists(dest):
            continue
        code = curl("https://apps.apple.com/%s/app/id%s" % (cc, a), dest)
        print("listing", a, cc, "->", code, flush=True)


def main():
    mode = sys.argv[1]
    ids = read_ids(sys.argv[2])
    if mode == "lookup":
        do_lookup(ids, sys.argv[3].split(","))
    elif mode == "dev":
        do_dev(ids, sys.argv[3])
    elif mode == "reviews":
        do_reviews(ids, sys.argv[3], int(sys.argv[4]))
    elif mode == "listing":
        do_listing(ids, sys.argv[3])
    else:
        sys.exit("unknown mode")


if __name__ == "__main__":
    main()
