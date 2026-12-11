#!/usr/bin/env python3
"""Fetch (or reuse from cache) public App Store listing pages for the AI-planner
profile set and parse the JSON embedded in each page.

Only the public listing page https://apps.apple.com/{cc}/app/id{id} is requested,
with curl's default user agent, one request every PAUSE seconds, and a 60 s
back-off on 403 / 429. Pages already cached by earlier jobs in the session
scratchpad are reused, never refetched.

Usage:
  python3 ai_planners_appstore_pages.py <targets.tsv> <out.json> <cache_dir> [extra_cache_dir ...]
    targets.tsv : lines of "<key>\t<apple_id>\t<comma-separated storefronts>"
    out.json    : parsed result, one record per key/storefront
    cache_dir   : where new pages are written ({id}_{cc}.html)
    extra cache : directories searched first ({id}_{cc}.html or {cc}_{id}.html)

Parsed fields: title, subtitle, seller, platforms, description, rating average and
histogram, in-app purchase list, version history (up to 25 entries), information
annotations (size, languages, compatibility, copyright), privacy types, in-app
events, Editors' Choice flag.
"""
import json
import os
import re
import subprocess
import sys
import time

PAUSE = float(os.environ.get("APPSTORE_PAUSE", "3"))


def fetch(url, dest):
    r = subprocess.run(
        ["curl", "-sS", "-L", "-m", "60", "-o", dest,
         "-w", "%{http_code}", url],
        capture_output=True, text=True)
    return (r.stdout or "").strip()


def find_cached(aid, cc, dirs):
    for d in dirs:
        for name in ("%s_%s.html" % (aid, cc), "%s_%s.html" % (cc, aid)):
            p = os.path.join(d, name)
            if os.path.exists(p) and os.path.getsize(p) > 50000:
                return p
    return None


def walk_kind(o, kind, out):
    if isinstance(o, dict):
        if o.get("$kind") == kind:
            out.append(o)
        for v in o.values():
            walk_kind(v, kind, out)
    elif isinstance(o, list):
        for v in o:
            walk_kind(v, kind, out)


def parse(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    res = {"cache_file": path}
    m = re.search(
        r'<script type="application/json" id="serialized-server-data">(.*?)</script>',
        s, re.S)
    if not m:
        res["error"] = "no serialized-server-data"
        return res
    d = json.loads(m.group(1))
    try:
        dd = d["data"][0]["data"]
    except Exception:
        res["error"] = "unexpected json layout"
        return res
    res["title"] = dd.get("title")
    res["platforms"] = dd.get("appPlatforms")
    res["canonical_url"] = dd.get("canonicalURL")
    lock = dd.get("lockup") or {}
    res["subtitle"] = lock.get("subtitle")
    res["bundle_id"] = lock.get("bundleId")
    res["editors_choice"] = lock.get("isEditorsChoice")
    res["developer"] = (dd.get("developerAction") or {}).get("title")
    sm = dd.get("shelfMapping") or {}
    # description
    try:
        it = sm["description"]["items"][0]
        para = it.get("paragraph")
        res["description"] = para.get("text") if isinstance(para, dict) else para
    except Exception:
        res["description"] = None
    # ratings
    try:
        it = sm["productRatings"]["items"][0]
        res["rating_average"] = it.get("ratingAverage")
        res["rating_count"] = it.get("totalNumberOfRatings")
        res["rating_histogram_5_to_1"] = it.get("ratingCounts")
    except Exception:
        pass
    # version history
    vh = []
    try:
        shelf = sm["mostRecentVersion"]
        page = (shelf.get("seeAllAction") or {}).get("pageData") or {}
        items = []
        for sh in page.get("shelves") or []:
            items.extend(sh.get("items") or [])
        if not items:
            items = shelf.get("items") or []
        for it in items:
            vh.append({"version": (it.get("primarySubtitle") or "").replace("Version ", ""),
                       "date": it.get("secondarySubtitle"),
                       "notes": it.get("text")})
    except Exception:
        pass
    res["version_history"] = vh
    # information annotations (seller, size, IAP, languages, ...)
    info = {}
    iap = []
    try:
        for a in sm["information"]["items"]:
            title = a.get("title")
            if title == "In-App Purchases":
                for it in a.get("items") or []:
                    if it.get("$kind") == "textPair":
                        iap.append([it.get("leadingText"), it.get("trailingText")])
                info[title] = a.get("summary")
            else:
                summ = a.get("summary")
                extra = []
                for it in a.get("items") or []:
                    for k in ("text", "leadingText", "trailingText"):
                        if it.get(k):
                            extra.append(str(it.get(k)))
                info[title] = summ if summ else " | ".join(extra)[:600]
    except Exception:
        pass
    res["information"] = info
    res["iap"] = iap
    # information ribbon badges (ratings, age, chart rank, developer, language, size)
    badges = []
    try:
        for b in sm["informationRibbon"]["items"]:
            badges.append({"heading": b.get("heading"), "content": str(b.get("content"))[:80],
                           "caption": b.get("caption")})
    except Exception:
        pass
    res["badges"] = badges
    # privacy
    priv = []
    try:
        for p in sm["privacyTypes"]["items"]:
            cats = [c.get("title") for c in (p.get("categories") or [])]
            priv.append({"type": p.get("title"), "categories": cats})
    except Exception:
        pass
    res["privacy"] = priv
    # in-app events
    ev = []
    try:
        for e in sm["appEvents"]["items"]:
            ev.append({"title": e.get("title"), "subtitle": e.get("subtitle"),
                       "kind": e.get("appEventBadgeKind") or e.get("kind"),
                       "start": e.get("startDate"), "end": e.get("endDate")})
    except Exception:
        pass
    res["events"] = ev
    res["has_editors_choice_review"] = bool(
        (sm.get("editorsChoiceProductReviews") or {}).get("items"))
    res["watch_screenshots"] = len((sm.get("product_media_watch_") or {}).get("items") or [])
    res["phone_screenshots"] = len((sm.get("product_media_phone_") or {}).get("items") or [])
    return res


def main():
    targets, out_file, cache_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    extra = sys.argv[4:]
    os.makedirs(cache_dir, exist_ok=True)
    out = {}
    if os.path.exists(out_file):
        out = json.load(open(out_file, encoding="utf-8"))
    for line in open(targets, encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        key, aid, sfs = line.split("\t")[:3]
        for cc in sfs.split(","):
            k = "%s|%s" % (key, cc)
            if k in out and not out[k].get("error"):
                continue
            path = find_cached(aid, cc, [cache_dir] + extra)
            source = "cache"
            if not path:
                url = "https://apps.apple.com/%s/app/id%s" % (cc, aid)
                path = os.path.join(cache_dir, "%s_%s.html" % (aid, cc))
                code = fetch(url, path)
                tries = 0
                while code in ("403", "429", "503", "000") and tries < 2:
                    tries += 1
                    time.sleep(60)
                    code = fetch(url, path)
                source = "fetched http %s" % code
                time.sleep(PAUSE)
                if code != "200":
                    out[k] = {"key": key, "id": aid, "storefront": cc, "error": source}
                    print(k, source, flush=True)
                    continue
            try:
                rec = parse(path)
            except Exception as e:  # noqa
                rec = {"error": "parse: %s" % e}
            rec.update({"key": key, "id": aid, "storefront": cc, "source": source,
                        "file_mtime": time.strftime("%Y-%m-%d", time.gmtime(os.path.getmtime(path)))})
            out[k] = rec
            print(k, source, rec.get("title"), "| versions:", len(rec.get("version_history") or []),
                  "| iap:", len(rec.get("iap") or []), rec.get("error") or "", flush=True)
            json.dump(out, open(out_file, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(out, open(out_file, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
