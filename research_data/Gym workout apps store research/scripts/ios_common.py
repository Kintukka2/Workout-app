#!/usr/bin/env python3
"""Shared configuration and helpers for the iOS App Store harvest
(gym / strength-training workout apps, data as of 11 December 2026).

Public endpoints used (and nothing else):
  * Legacy RSS top charts   https://itunes.apple.com/{cc}/rss/{chart}/limit=200[/genre=6013]/json
  * iTunes Search API       https://itunes.apple.com/search?term=..&entity=software&country=..&limit=200
  * iTunes Lookup API       https://itunes.apple.com/lookup?id=..&country=..

Raw responses are cached (gzip) OUTSIDE the repo, under RAW_DIR (override with
the IOS_RAW_DIR environment variable); derived datasets go to ../ios relative
to this file.  A rerun never refetches a cached resource unless the cache file
is deleted.

Pipeline:  ios_01_fetch_charts.py -> ios_02_fetch_search.py ->
           ios_03_fetch_lookup.py -> ios_04_build_datasets.py ->
           ios_05_analysis.py (tables) / ios_06_web_search_check.py (spot checks)

To keep the cache compact the bulky, analysis-irrelevant URL arrays are
replaced by counts before a response is written to the cache:
  screenshotUrls / ipadScreenshotUrls / appletvScreenshotUrls / supportedDevices
  -> "_n_<field>" (integer); artworkUrl60 / artworkUrl100 are dropped
  (artworkUrl512 is kept).  Search caches additionally drop description /
  releaseNotes (those are taken from the lookup cache, one copy per app).
"""
import datetime as dt
import gzip
import hashlib
import json
import os
import re
import sys
import time

import requests

# --------------------------------------------------------------------------
# Paths
# --------------------------------------------------------------------------
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(SCRIPTS_DIR, "..", "ios"))
RAW_DIR = os.environ.get("IOS_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/ios")

CHART_DIR = os.path.join(RAW_DIR, "charts")
SEARCH_DIR = os.path.join(RAW_DIR, "search")
LOOKUP_DIR = os.path.join(RAW_DIR, "lookup")
WEB_DIR = os.path.join(RAW_DIR, "web")
FETCH_LOG = os.path.join(RAW_DIR, "fetch_log.jsonl")

# --------------------------------------------------------------------------
# Scope
# --------------------------------------------------------------------------
COUNTRIES = ["us", "gb", "au", "ca", "de"]
CHARTS = {
    "topfreeapplications": "top_free",
    "toppaidapplications": "top_paid",
    "topgrossingapplications": "top_grossing",
}
HF_GENRE = 6013  # Health & Fitness

# (keyword, group, is_brand).  ORDER MATTERS: it is the order given in the
# research brief; "first 40" refers to this order.
KEYWORDS = [
    ("gym workout", "head", 0),
    ("gym", "head", 0),
    ("workout", "head", 0),
    ("fitness", "head", 0),
    ("workout tracker", "tracker_log", 0),
    ("gym tracker", "tracker_log", 0),
    ("gym log", "tracker_log", 0),
    ("workout log", "tracker_log", 0),
    ("lift log", "tracker_log", 0),
    ("training log", "tracker_log", 0),
    ("gym diary", "tracker_log", 0),
    ("workout journal", "tracker_log", 0),
    ("weight lifting", "strength", 0),
    ("weightlifting tracker", "tracker_log", 0),
    ("weight training", "strength", 0),
    ("strength training", "strength", 0),
    ("resistance training", "strength", 0),
    ("workout planner", "planner_routine", 0),
    ("gym workout planner", "planner_routine", 0),
    ("gym planner", "planner_routine", 0),
    ("workout plan", "planner_routine", 0),
    ("workout routine", "planner_routine", 0),
    ("gym routine", "planner_routine", 0),
    ("workout app", "head", 0),
    ("gym app", "head", 0),
    ("lifting app", "strength", 0),
    ("exercise tracker", "tracker_log", 0),
    ("exercise library", "planner_routine", 0),
    ("bodybuilding", "strength", 0),
    ("powerlifting", "discipline_tool", 0),
    ("muscle building", "strength", 0),
    ("hypertrophy", "strength", 0),
    ("progressive overload", "strength", 0),
    ("push pull legs", "strength", 0),
    ("5x5", "discipline_tool", 0),
    ("rep counter", "discipline_tool", 0),
    ("rest timer", "discipline_tool", 0),
    ("1rm calculator", "discipline_tool", 0),
    ("plate calculator", "discipline_tool", 0),
    ("barbell", "strength", 0),
    ("dumbbell workout", "home_audience", 0),
    ("kettlebell workout", "discipline_tool", 0),
    ("calisthenics", "discipline_tool", 0),
    ("crossfit", "discipline_tool", 0),
    ("hiit workout", "home_audience", 0),
    ("abs workout", "home_audience", 0),
    ("home workout", "home_audience", 0),
    ("workout for women", "home_audience", 0),
    ("workout for men", "home_audience", 0),
    ("strength training for women", "home_audience", 0),
    ("gym for beginners", "home_audience", 0),
    ("personal trainer", "coach_ai", 0),
    ("online personal trainer", "coach_ai", 0),
    ("fitness coach", "coach_ai", 0),
    ("ai workout", "coach_ai", 0),
    ("ai personal trainer", "coach_ai", 0),
    ("ai fitness coach", "coach_ai", 0),
    ("workout generator", "coach_ai", 0),
    ("fitness tracker", "head", 0),
    ("strong", "brand", 1),
    ("hevy", "brand", 1),
    ("fitbod", "brand", 1),
    ("jefit", "brand", 1),
    ("stronglifts", "brand", 1),
    ("boostcamp", "brand", 1),
    ("caliber", "brand", 1),
    ("ladder", "brand", 1),
]
KEYWORD_LIST = [k for k, _, _ in KEYWORDS]
KEYWORD_GROUP = {k: g for k, g, _ in KEYWORDS}
# Extension beyond the brief's (English) list: five German-language terms searched
# in the DE storefront only, to see what local demand surfaces.  They never enter
# the US / GB / AU keyword-visibility counts.
DE_LOCAL_KEYWORDS = ["krafttraining", "trainingsplan", "trainingstagebuch", "fitnessstudio", "muskelaufbau"]
KEYWORD_GROUP.update({k: "de_local" for k in DE_LOCAL_KEYWORDS})
ALL_KEYWORDS = KEYWORD_LIST + DE_LOCAL_KEYWORDS
BRAND_KEYWORDS = [k for k, _, b in KEYWORDS if b]
GENERIC_KEYWORDS = [k for k, _, b in KEYWORDS if not b]
FIRST_40 = KEYWORD_LIST[:40]

# The 15 most important generic keywords (used for CA / DE searches and for
# the "core keyword" tables in the notes).
CORE15 = [
    "gym workout", "gym", "workout", "workout tracker", "gym tracker",
    "gym log", "workout log", "weight lifting", "strength training",
    "workout planner", "gym workout planner", "workout plan", "workout app",
    "ai workout", "personal trainer",
]
# Keywords that are unambiguously about gym / strength training.  Used for the
# newcomer screen and for keyword-visibility scores ("core gym keywords").
CORE_GYM = [k for k, g, b in KEYWORDS
            if g in ("tracker_log", "strength", "planner_routine") or k in (
                "gym workout", "gym", "workout", "workout app", "gym app",
                "ai workout", "ai personal trainer", "ai fitness coach",
                "workout generator", "personal trainer", "fitness coach",
                "gym for beginners", "strength training for women")]

# Search plan: country -> keyword list
SEARCH_PLAN = [
    ("us", KEYWORD_LIST),
    ("gb", FIRST_40),
    ("au", FIRST_40),
    ("ca", CORE15),
    ("de", CORE15),
    ("gb", KEYWORD_LIST[40:]),
    ("au", KEYWORD_LIST[40:]),
    ("de", DE_LOCAL_KEYWORDS),
]

# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------
def now_utc():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def log(msg):
    print(f"[{now_utc()}] {msg}", flush=True)


def write_cache(path, meta, body):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as f:
        json.dump({"_meta": meta, "body": body}, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def read_cache(path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


BULKY_COUNT_FIELDS = ("screenshotUrls", "ipadScreenshotUrls", "appletvScreenshotUrls", "supportedDevices")
DROP_FIELDS = ("artworkUrl60", "artworkUrl100")
SEARCH_EXTRA_DROP = ("description", "releaseNotes", "artworkUrl512", "features", "advisories")


def slim_app(rec, for_search=False):
    """Compact an iTunes API app record (see module docstring)."""
    out = dict(rec)
    for k in BULKY_COUNT_FIELDS:
        if k in out:
            out["_n_" + k] = len(out[k] or [])
            del out[k]
    for k in DROP_FIELDS:
        out.pop(k, None)
    if for_search:
        for k in SEARCH_EXTRA_DROP:
            out.pop(k, None)
        if "languageCodesISO2A" in out:
            out["_n_languageCodesISO2A"] = len(out["languageCodesISO2A"] or [])
            del out["languageCodesISO2A"]
    return out


class Fetcher:
    """HTTP GET with polite pacing, backoff on 403/429 and a JSONL fetch log.

    The proxy and CA bundle come from the environment (HTTPS_PROXY,
    REQUESTS_CA_BUNDLE); TLS verification is never disabled.
    """

    def __init__(self, sleep_after=4.2):
        self.s = requests.Session()
        self.s.headers["User-Agent"] = "Mozilla/5.0 (compatible; store-research-script/1.0)"
        self.s.headers["Accept"] = "application/json, text/javascript, */*;q=0.5"
        self.sleep_after = sleep_after
        os.makedirs(RAW_DIR, exist_ok=True)

    def _log(self, rec):
        with open(FETCH_LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    def get(self, url, params=None, kind="", sleep_after=None, max_retries=6):
        sleep_after = self.sleep_after if sleep_after is None else sleep_after
        backoffs = [60, 90, 120, 120, 120, 120]
        last_err = None
        for attempt in range(max_retries):
            t0 = time.time()
            started = now_utc()
            try:
                r = self.s.get(url, params=params, timeout=120)
            except requests.exceptions.ProxyError as e:  # policy denial -> do not hammer
                self._log({"kind": kind, "url": url, "params": params, "started": started,
                           "error": f"ProxyError: {e}"[:300], "attempt": attempt})
                raise
            except requests.RequestException as e:
                last_err = e
                wait = 20 * (attempt + 1)
                self._log({"kind": kind, "url": url, "params": params, "started": started,
                           "error": repr(e)[:300], "attempt": attempt, "wait": wait})
                log(f"  network error {e!r}; retry in {wait}s")
                time.sleep(wait)
                continue
            rec = {"kind": kind, "url": r.url, "started": started, "status": r.status_code,
                   "bytes": len(r.content), "elapsed_s": round(time.time() - t0, 2),
                   "attempt": attempt, "server_date": r.headers.get("date")}
            self._log(rec)
            if r.status_code in (403, 429):
                wait = backoffs[min(attempt, len(backoffs) - 1)]
                log(f"  HTTP {r.status_code} (rate limit) -> backing off {wait}s")
                time.sleep(wait)
                continue
            if r.status_code >= 500:
                wait = 15 * (attempt + 1)
                log(f"  HTTP {r.status_code} -> retry in {wait}s")
                time.sleep(wait)
                continue
            time.sleep(sleep_after)
            return r, started
        raise RuntimeError(f"giving up on {url} params={params}: {last_err}")


def sha1_hex(b):
    return hashlib.sha1(b).hexdigest()


if __name__ == "__main__":
    print("OUT_DIR", OUT_DIR)
    print("RAW_DIR", RAW_DIR)
    print("keywords", len(KEYWORD_LIST), "brand", len(BRAND_KEYWORDS), "core_gym", len(CORE_GYM))
    n = sum(len(k) for _, k in SEARCH_PLAN)
    print("planned search calls", n)
    sys.exit(0)
