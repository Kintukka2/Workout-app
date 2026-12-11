#!/usr/bin/env python3
"""Shared paths, constants and helpers for the cross-store registry (note 25).

Store data as of 11 December 2026.  Everything here reads the derived datasets in
../ios, ../android and ../pricing; the spot-check scripts (xs_00*) are the only ones
that touch the network.  Raw responses are cached OUTSIDE the repo under RAW_DIR.

Conventions used by all xs_* scripts
  * iOS rating counts are per storefront (US unless a column says otherwise).
  * Google Play installs and ratings are lifetime, worldwide counters.
  * The two are never added or compared as like for like; cross-store measures are
    built from within-store ranks or from ratios that are read relative to the
    median of the matched set.
  * Segments and tiers are the harvesters' classification (analyst inference).
"""
import csv
import difflib
import os
import re

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(SCRIPTS_DIR, ".."))
IOS = os.path.join(DATA, "ios")
GP = os.path.join(DATA, "android")
PRICING = os.path.join(DATA, "pricing")
OUT = os.path.join(DATA, "cross_store")
REPO = os.path.normpath(os.path.join(DATA, "..", ".."))
FIG_DIR = os.path.join(REPO, "reports", "figures")
RAW_DIR = os.environ.get("XS_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/cross_store")
GP_RAW_APPS = os.environ.get("XS_GP_RAW_APPS", "/tmp/claude-0/s/464126820108/scratchpad/raw/android/apps")

SNAPSHOT = "2026-12-11"
GYM_SEGMENTS = ["strength_tracker", "ai_planner", "programs_coaching"]
MM = "massmarket_home_workout"
SEG_LABEL = {
    "strength_tracker": "Strength tracker", "ai_planner": "AI planner",
    "programs_coaching": "Programs / coaching", "massmarket_home_workout": "Mass-market home workout",
    "niche_discipline": "Niche discipline", "gym_chain_member": "Gym chain member",
    "wearable_platform_equipment": "Wearable / equipment", "coaching_platform_b2b": "Coaching platform (B2B)",
    "nutrition_adjacent": "Nutrition adjacent", "other_fitness": "Other fitness", "out_of_scope": "Out of scope",
}
SEG_SHORT = {"strength_tracker": "ST", "ai_planner": "AI", "programs_coaching": "PC", "massmarket_home_workout": "MM",
             "niche_discipline": "ND", "gym_chain_member": "GC", "wearable_platform_equipment": "WE",
             "coaching_platform_b2b": "B2B", "nutrition_adjacent": "NU", "other_fitness": "OF", "out_of_scope": "x", "": ""}
IOS_COUNTRIES = ["us", "gb", "au", "ca", "de"]
GP_CHART_COUNTRIES = ["us", "gb", "au", "ca", "de", "in", "br"]

# Website hosts that say nothing about who the publisher is.
GENERIC_DOMS = {
    "", "com", "google.com", "apple.com", "facebook.com", "instagram.com", "linktr.ee", "github.io", "notion.site",
    "notion.so", "wixsite.com", "wix.com", "blogspot.com", "youtube.com", "twitter.com", "x.com", "tiktok.com",
    "linkedin.com", "carrd.co", "webflow.io", "netlify.app", "vercel.app", "web.app", "firebaseapp.com",
    "wordpress.com", "medium.com", "bit.ly", "t.me", "telegram.org", "weebly.com", "squarespace.com",
    "framer.website", "framer.app", "herokuapp.com", "pages.dev", "github.com", "godaddysites.com",
    "mystrikingly.com", "site123.me", "business.site", "app.link", "onelink.me", "page.link", "termsfeed.com",
    "freeprivacypolicy.com", "iubenda.com", "flycricket.io", "app-privacy-policy.com", "privacypolicies.com",
    "google.com.vn", "uscreen.io", "kinsta.cloud", "fly.dev", "fitbudd.com",
}
# Bundle / package prefixes that are too generic to identify a publisher.
GENERIC_PREF = {
    "com.app", "com.fitness", "com.workout", "com.gym", "com.home", "com.fit", "com.health", "com.my", "com.the",
    "com.mobile", "com.android", "com.ios", "app.fitness", "com.apps", "com.example", "org.reactjs", "com.company",
    "com.google", "com.apple", "com.gymworkout", "com.strong", "com.tv", "br.com", "uk.co", "nz.co", "com.github",
    "com.trainerize", "com.kahunas", "eu.virtuagym", "digifit.android",
}
_CORP = (r"\b(inc|llc|ltd|limited|gmbh|pty|co|corp|corporation|company|s l|sl|ab|as|bv|b v|oy|sia|ou|srl|sarl|sas|ug|"
         r"pte|lda|ltda|apps|app|studio|studios|team|technologies|technology|tech|labs|lab|software|mobile|group|"
         r"holdings|the|me|sa|s a)\b")


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(path, rows, cols):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        for r in rows:
            w.writerow({c: ("" if r.get(c) is None else r.get(c)) for c in cols})
    print(f"wrote {os.path.relpath(path, DATA)}: {len(rows)} rows")


def num(x, default=None):
    """Parse a number from a CSV cell; blank -> default."""
    if x is None:
        return default
    if isinstance(x, (int, float)):
        return x
    x = str(x).strip()
    if x == "" or x.lower() in ("nan", "none", "undefined"):
        return default
    try:
        v = float(x)
    except ValueError:
        return default
    return int(v) if v.is_integer() else v


def domain(url):
    """Registrable-looking domain of a URL (no public-suffix list; good enough for matching)."""
    u = (url or "").lower().strip()
    u = re.sub(r"^https?://", "", u).split("/")[0].split("?")[0].split("#")[0]
    u = re.sub(r"^www\.", "", u)
    parts = [p for p in u.split(".") if p]
    if len(parts) >= 3 and parts[-2] in ("co", "com", "org", "net") and len(parts[-1]) == 2:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:]) if len(parts) >= 2 else u


def norm_dev(s):
    s = (s or "").lower()
    s = re.sub(r"[^a-z0-9 ]+", " ", s)
    s = re.sub(_CORP, " ", s)
    return " ".join(s.split())


def norm_title(s):
    s = re.sub(r"[^a-z0-9 ]+", " ", (s or "").lower())
    return " ".join(s.split())


def brand(s):
    """Text before the first separator of a store title ("Hevy - Workout Tracker" -> "hevy")."""
    return norm_title(re.split(r"[:\-–—|・,]", s or "")[0])


def id_prefix(b):
    p = (b or "").lower().split(".")
    return ".".join(p[:2]) if len(p) >= 3 else ""


def sim(a, b):
    return difflib.SequenceMatcher(None, a, b).ratio()


def months_between(d0, d1=SNAPSHOT):
    """Months between two ISO dates (30.4375-day months); None when a date is missing."""
    import datetime as dt
    try:
        a = dt.date.fromisoformat(str(d0)[:10])
        b = dt.date.fromisoformat(str(d1)[:10])
    except ValueError:
        return None
    return (b - a).days / 30.4375


def days_between(d0, d1=SNAPSHOT):
    import datetime as dt
    try:
        a = dt.date.fromisoformat(str(d0)[:10])
        b = dt.date.fromisoformat(str(d1)[:10])
    except ValueError:
        return None
    return (b - a).days


def fmt_int(v):
    v = num(v)
    return "" if v is None else f"{int(round(v)):,}"


def compact(v, tick=False):
    """Numbers for chart labels and table cells: in full under 10,000 (1,284), then 12K / 108K / 4.2M / 1.3B.
    tick=True drops a trailing .0 (10M, 2B) for axis ticks."""
    v = num(v)
    if v is None:
        return ""
    a = abs(v)
    if a >= 1e9:
        s = f"{v / 1e9:.1f}B"
    elif a >= 1e6:
        s = f"{v / 1e6:.1f}M"
    elif a >= 1e4:
        return f"{v / 1e3:.0f}K"
    else:
        return f"{int(round(v)):,}"
    return s.replace(".0", "") if tick else s
