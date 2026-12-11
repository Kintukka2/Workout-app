#!/usr/bin/env python3
"""Step 1 of the iOS listing teardown (data as of 11 December 2026).

Builds the app set from ../ios/ios_universe.csv and fetches the public App Store
listing page https://apps.apple.com/{cc}/app/id{app_id} for

  * US: every app in the set,
  * AU + GB: the 80 largest apps (by US rating count) of the three core segments,
  * GB only, as a fallback: apps the universe marks as not sold on the US store.

App set (segments / tiers are the harvesters' classification):
  * every tier-1 and tier-2 app in strength_tracker, ai_planner, programs_coaching
  * top 30 massmarket_home_workout, top 12 gym_chain_member,
    top 10 coaching_platform_b2b, top 12 wearable_platform_equipment
    by us_rating_count.

Politeness / access rules (see ../README.md):
  * only the public listing page is requested (no Search API, no private API);
  * one connection, one request every PAUSE seconds (default 3.5 s; the run of
    11 Dec 2026 started at 1.6 s and was slowed after the first HTTP 429);
  * 60 s back-off on 403 / 429 / 5xx, at most 3 retries;
  * one gzip copy per page is cached OUTSIDE the repo under RAW_DIR, a rerun never
    refetches a cached page;
  * pages already downloaded today by the pricing job (scratchpad/html) are
    imported instead of being requested again (logged as source=reused_cache);
  * default curl user agent, no disguise.

The app set is frozen once written (other jobs rebuild the universe during the
day); set IOS_LISTING_REBUILD_SET=1 to rebuild it from the current universe.

Outputs
  ../ios_listing/ios_listing_app_set.csv      the app set with the AU/GB flag
  RAW_DIR/pages/{app_id}_{cc}.html.gz         raw pages
  RAW_DIR/fetch_log.jsonl                     one line per page (status, bytes, time)
"""
import csv
import gzip
import json
import os
import subprocess
import sys
import time

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.normpath(os.path.join(SCRIPTS_DIR, ".."))
UNIVERSE = os.path.join(DATA_DIR, "ios", "ios_universe.csv")
OUT_DIR = os.path.join(DATA_DIR, "ios_listing")
RAW_DIR = os.environ.get(
    "IOS_LISTING_RAW_DIR",
    "/tmp/claude-0/s/464126820108/scratchpad/raw/ios_listing")
PAGES_DIR = os.path.join(RAW_DIR, "pages")
FETCH_LOG = os.path.join(RAW_DIR, "fetch_log.jsonl")
REUSE_DIR = os.environ.get(
    "IOS_LISTING_REUSE_DIR", "/tmp/claude-0/s/464126820108/scratchpad/html")
PAUSE = float(os.environ.get("IOS_LISTING_PAUSE", "3.5"))
MARK = 'id="serialized-server-data"'

CORE_SEGMENTS = ["strength_tracker", "ai_planner", "programs_coaching"]
EXTRA_SEGMENTS = [("massmarket_home_workout", 30), ("gym_chain_member", 12),
                  ("coaching_platform_b2b", 10),
                  ("wearable_platform_equipment", 12)]
N_LOCAL = 80  # apps that also get the AU and GB page


def rating_count(row):
    try:
        return int(float(row.get("us_rating_count") or 0))
    except ValueError:
        return 0


def build_app_set():
    rows = list(csv.DictReader(open(UNIVERSE, encoding="utf-8")))
    core = [r for r in rows
            if r["segment"] in CORE_SEGMENTS and r["tier"] in ("1", "2")]
    extra = []
    for seg, n in EXTRA_SEGMENTS:
        seg_rows = sorted((r for r in rows if r["segment"] == seg),
                          key=lambda r: (-rating_count(r), r["app_id"]))
        extra += seg_rows[:n]
    local_ids = {r["app_id"] for r in sorted(
        core, key=lambda r: (-rating_count(r), r["app_id"]))[:N_LOCAL]}
    out = []
    seen = set()
    for r in core + extra:
        if r["app_id"] in seen:
            continue
        seen.add(r["app_id"])
        out.append({
            "app_id": r["app_id"],
            "name": r["name"],
            "developer": r["developer"],
            "segment": r["segment"],
            "tier": r["tier"],
            "us_rating_count": rating_count(r),
            "us_rating": r["us_rating"],
            "selection_rule": ("core_tier1_2" if r["segment"] in CORE_SEGMENTS
                               else "top_n_by_us_rating_count"),
            "au_gb_set": "1" if r["app_id"] in local_ids else "0",
            "available_us_universe": r.get("available_us", ""),
            "universe_release_date": r.get("release_date", ""),
            "universe_last_update": r.get("last_update", ""),
            "store_url": r.get("store_url", ""),
        })
    return out


def curl(url, dest):
    r = subprocess.run(
        ["curl", "-sS", "-L", "-m", "60", "--compressed", "-o", dest,
         "-w", "%{http_code} %{url_effective}", url],
        capture_output=True, text=True)
    out = (r.stdout or "").strip().split(" ", 1)
    code = out[0] if out else ""
    eff = out[1] if len(out) > 1 else ""
    return code, eff, (r.stderr or "").strip()


def log(rec):
    with open(FETCH_LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def has_data(raw):
    return MARK.encode() in raw


def main():
    os.makedirs(PAGES_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    set_path = os.path.join(OUT_DIR, "ios_listing_app_set.csv")
    if os.path.exists(set_path) and os.environ.get("IOS_LISTING_REBUILD_SET") != "1":
        # the universe file is rebuilt by other jobs during the day: keep the
        # app set frozen once written (set IOS_LISTING_REBUILD_SET=1 to rebuild)
        apps = list(csv.DictReader(open(set_path, encoding="utf-8")))
    else:
        apps = build_app_set()
        with open(set_path, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(apps[0].keys()))
            w.writeheader()
            w.writerows(apps)
    todo = [(a["app_id"], "us") for a in apps]
    for cc in ("au", "gb"):
        todo += [(a["app_id"], cc) for a in apps if a["au_gb_set"] == "1"]
    # apps that the universe marks as not sold on the US storefront: the US page
    # is still requested (it documents the 404), and the GB page is fetched as a
    # fallback so that the app has a listing row at all
    todo += [(a["app_id"], "gb") for a in apps
             if a["available_us_universe"] == "0" and a["au_gb_set"] != "1"]
    print("apps:", len(apps), "pages wanted:", len(todo), flush=True)

    n_cached = n_reused = n_fetched = n_bad = 0
    for i, (aid, cc) in enumerate(todo):
        dest = os.path.join(PAGES_DIR, "%s_%s.html.gz" % (aid, cc))
        if os.path.exists(dest):
            n_cached += 1
            continue
        url = "https://apps.apple.com/%s/app/id%s" % (cc, aid)
        # 1) import a page another job already downloaded today
        reuse = os.path.join(REUSE_DIR, "%s_%s.html" % (aid, cc))
        if os.path.exists(reuse):
            raw = open(reuse, "rb").read()
            if has_data(raw):
                with gzip.open(dest, "wb") as g:
                    g.write(raw)
                log({"app_id": aid, "cc": cc, "url": url, "http": "200",
                     "bytes": len(raw), "source": "reused_cache",
                     "fetched_utc": time.strftime(
                         "%Y-%m-%dT%H:%M:%SZ",
                         time.gmtime(os.path.getmtime(reuse))),
                     "status": "ok"})
                n_reused += 1
                continue
        # 2) fetch
        tmp = dest + ".tmp"
        status = "error"
        code = eff = err = ""
        raw = b""
        for attempt in range(4):
            code, eff, err = curl(url, tmp)
            raw = open(tmp, "rb").read() if os.path.exists(tmp) else b""
            if code == "200" and has_data(raw):
                status = "ok"
                break
            if code in ("403", "429", "500", "502", "503", "504", "000"):
                print("  back-off 60 s on http", code, aid, cc, flush=True)
                time.sleep(60)
                continue
            if code == "404":
                status = "not_found"
                break
            # 200 without embedded data: retry once after a short wait
            if attempt == 0:
                time.sleep(20)
                continue
            status = "no_embedded_data"
            break
        rec = {"app_id": aid, "cc": cc, "url": url, "http": code,
               "effective_url": eff, "bytes": len(raw), "source": "fetched",
               "fetched_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "status": status}
        if err:
            rec["curl_error"] = err[:200]
        if status == "ok":
            with gzip.open(dest, "wb") as g:
                g.write(raw)
            n_fetched += 1
        else:
            # keep the (small) failed response so a rerun does not refetch it
            with gzip.open(dest, "wb") as g:
                g.write(raw)
            n_bad += 1
        if os.path.exists(tmp):
            os.remove(tmp)
        log(rec)
        print("%4d/%d %s %s http=%s %s bytes=%d" % (
            i + 1, len(todo), aid, cc, code, status, len(raw)), flush=True)
        time.sleep(PAUSE)
    print("done cached=%d reused=%d fetched=%d bad=%d" % (
        n_cached, n_reused, n_fetched, n_bad), flush=True)


if __name__ == "__main__":
    sys.exit(main())
