#!/usr/bin/env python3
"""Profile helper: read (and, only when not cached, fetch) public App Store listing pages
https://apps.apple.com/<storefront>/app/id<ID> and extract the facts a competitor dossier needs
from the JSON embedded in the page ("serialized-server-data"):

  title, subtitle, seller, size, category, compatibility (iPhone / iPad / Apple Watch / Vision / Mac),
  languages, age rating, platforms, Editors' Choice badge + editorial note, rating average / count /
  histogram, In-App Purchases list (names + prices), FULL version history (version, date, notes),
  "Featured In" story titles, in-app events, description.

Only the public listing page is requested (no iTunes Search API). Pages are cached OUTSIDE the repo;
a page already present in one of the cache folders is never refetched.

Usage:
  python3 profiles_appstore_pages.py <ids.tsv> <out.jsonl> <cache_dir> [storefronts] [extra_cache_dir ...]
    ids.tsv        lines of "<key>\t<apple_id>"
    cache_dir      where newly fetched pages are written as <id>_<storefront>.html
    storefronts    comma list, default "us"
    extra_cache    read-only folders searched first (<id>_<sf>.html or <id>_<sf>.html.gz)

Politeness: one connection, APPSTORE_PAUSE seconds between requests (default 4), 60 s back-off on
403 / 429 / 503, at most 3 tries.
"""
import gzip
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
        ["curl", "-sS", "-L", "-m", "60", "-A", UA, "-o", dest,
         "-w", "%{http_code} %{url_effective}", url],
        capture_output=True, text=True)
    out = (r.stdout or "").strip().split(" ", 1)
    return (out[0] if out else ""), (out[1] if len(out) > 1 else ""), (r.stderr or "").strip()


def read_cached(aid, sf, dirs):
    for d in dirs:
        for name in ("%s_%s.html" % (aid, sf), "%s_%s.html.gz" % (aid, sf)):
            p = os.path.join(d, name)
            if os.path.exists(p) and os.path.getsize(p) > 20000:
                if name.endswith(".gz"):
                    return gzip.open(p, "rt", encoding="utf-8", errors="replace").read(), p
                return open(p, encoding="utf-8", errors="replace").read(), p
    return None, None


def walk_annotations(o, out):
    if isinstance(o, dict):
        if o.get("$kind") == "Annotation":
            out.append(o)
        for v in o.values():
            walk_annotations(v, out)
    elif isinstance(o, list):
        for v in o:
            walk_annotations(v, out)


def raw_texts(o, out):
    if isinstance(o, dict):
        if isinstance(o.get("rawText"), str):
            out.append(o["rawText"])
        for v in o.values():
            raw_texts(v, out)
    elif isinstance(o, list):
        for v in o:
            raw_texts(v, out)


def parse(s):
    res = {}
    m = re.search(r'<script type="application/json" id="serialized-server-data">(.*?)</script>', s, re.S)
    if not m:
        res["error"] = "no serialized-server-data"
        return res
    try:
        d = json.loads(m.group(1))
        dd = d["data"][0]["data"]
    except Exception as e:  # noqa
        res["error"] = "json: %s" % e
        return res
    lock = dd.get("lockup") or {}
    res["title"] = dd.get("title") or lock.get("title")
    res["subtitle"] = lock.get("subtitle")
    res["developer"] = (dd.get("developerAction") or {}).get("title")
    res["platforms"] = dd.get("appPlatforms")
    sm = dd.get("shelfMapping") or {}

    # ratings
    try:
        r = sm["productRatings"]["items"][0]
        res["rating_avg"] = r.get("ratingAverage")
        res["rating_count"] = r.get("totalNumberOfRatings")
        res["rating_hist_5_to_1"] = r.get("ratingCounts")
    except Exception:
        pass

    # badges (Editors' Choice, chart position, etc.)
    badges = []
    try:
        for b in sm["informationRibbon"]["items"]:
            badges.append({"type": b.get("type"), "heading": b.get("heading"), "caption": b.get("caption"),
                           "long": b.get("longCaption") or b.get("accessibilityTitle")})
    except Exception:
        pass
    res["badges"] = badges
    res["editors_choice"] = any(b.get("type") == "editorsChoice" for b in badges)
    try:
        res["editors_note"] = sm["editorsChoiceProductReviews"]["items"][0]["review"].get("notes")
    except Exception:
        res["editors_note"] = None

    # description
    try:
        it = sm["description"]["items"][0]
        txt = []
        raw_texts(it, txt)
        res["description"] = (it.get("text") if isinstance(it.get("text"), str) else None) or ("\n".join(txt) if txt else None)
    except Exception:
        res["description"] = None

    # information annotations
    ann = []
    walk_annotations(sm.get("information") or {}, ann)
    for a in ann:
        t = a.get("title")
        if t == "In-App Purchases":
            res["iap_summary"] = a.get("summary")
            res["iap"] = [[i.get("leadingText"), i.get("trailingText")] for i in a.get("items", []) if i.get("$kind") == "textPair"]
        elif t in ("Seller", "Provider"):
            res["seller"] = a.get("summary")
        elif t == "Size":
            res["size"] = a.get("summary")
        elif t == "Category":
            res["category"] = a.get("summary")
        elif t == "Languages":
            res["languages"] = a.get("summary")
        elif t == "Age Rating":
            res["age_rating"] = a.get("summary")
        elif t == "Copyright":
            res["copyright"] = a.get("summary")
        elif t == "Compatibility":
            txt = []
            raw_texts(a, txt)
            res["compatibility"] = " | ".join(x.replace("\n", ": ").replace("**", "") for x in txt) or a.get("summary")

    # version history
    vh = []
    try:
        shelves = sm["mostRecentVersion"]["seeAllAction"]["pageData"]["shelves"]
        for sh in shelves:
            for it in sh.get("items", []):
                if it.get("$kind") == "TitledParagraph":
                    vh.append({"version": it.get("primarySubtitle"), "date": it.get("secondarySubtitle"), "notes": it.get("text")})
    except Exception:
        try:
            it = sm["mostRecentVersion"]["items"][0]
            vh.append({"version": (it.get("primarySubtitle") or "").replace("Version ", ""), "date": it.get("secondarySubtitle"), "notes": it.get("text")})
        except Exception:
            pass
    for v in vh:
        mdate = re.match(r"\w{3} (\w{3}) (\d{2}) (\d{4})", v.get("date") or "")
        if mdate:
            mon = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}[mdate.group(1)]
            v["date"] = "%s-%02d-%s" % (mdate.group(3), mon, mdate.group(2))
    res["version_history"] = vh

    # featured-in stories and in-app events
    feat = []
    try:
        for it in sm["featuredIn"]["items"]:
            feat.append(((it.get("heading") or "") + ": " + (it.get("title") or "")).strip(": "))
    except Exception:
        pass
    res["featured_in"] = feat
    events = []
    for key, sh in sm.items():
        if "event" in key.lower():
            for it in (sh or {}).get("items", []):
                ev = it.get("appEvent") or it
                events.append({"title": ev.get("title"), "detail": ev.get("detail") or ev.get("subtitle"), "kind": ev.get("kind"),
                               "start": ev.get("startDate"), "end": ev.get("endDate")})
    res["in_app_events"] = events
    res["has_watch_screenshots"] = bool((sm.get("product_media_watch_") or {}).get("items"))
    return res


def main():
    ids_file, out_file, cache_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    sfs = (sys.argv[4] if len(sys.argv) > 4 else "us").split(",")
    extra = sys.argv[5:]
    os.makedirs(cache_dir, exist_ok=True)
    rows = []
    for line in open(ids_file, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            key, aid = line.split("\t")[:2]
            rows.append((key, aid))
    with open(out_file, "w", encoding="utf-8") as out:
        for key, aid in rows:
            for sf in sfs:
                url = "https://apps.apple.com/%s/app/id%s" % (sf, aid)
                s, src = read_cached(aid, sf, extra + [cache_dir])
                rec = {"key": key, "id": aid, "storefront": sf, "url": url}
                if s is None:
                    dest = os.path.join(cache_dir, "%s_%s.html" % (aid, sf))
                    code, eff, err = fetch(url, dest)
                    tries = 0
                    while code in ("403", "429", "503", "000") and tries < 2:
                        tries += 1
                        time.sleep(60)
                        code, eff, err = fetch(url, dest)
                    rec["http"] = code
                    rec["source"] = "fetched"
                    rec["fetched"] = time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime())
                    time.sleep(PAUSE)
                    if code == "200":
                        s = open(dest, encoding="utf-8", errors="replace").read()
                    else:
                        rec["error"] = err or ("http %s" % code)
                else:
                    rec["http"] = "200"
                    rec["source"] = "cache:" + src
                    rec["fetched"] = time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime(os.path.getmtime(src)))
                if s is not None:
                    rec.update(parse(s))
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                out.flush()
                print(key, sf, rec.get("http"), rec.get("source", "")[:12], "|", rec.get("title"), "| iap:", len(rec.get("iap") or []),
                      "| versions:", len(rec.get("version_history") or []), "| EC:", rec.get("editors_choice"), "|", rec.get("error", ""), flush=True)


if __name__ == "__main__":
    main()
