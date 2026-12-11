#!/usr/bin/env python3
"""Parse public App Store listing pages for the strength-tracker profiles (job 18).

For each (key, apple_id, storefront) it looks for a cached copy of
https://apps.apple.com/<sf>/app/id<ID> (first in the pricing job's cache, then in
this job's cache) and only fetches the page when no cached copy exists
(1 request, 5 s pause, back-off on 429/403). From the embedded
"serialized-server-data" JSON it extracts: title, subtitle, seller, platforms,
rating + histogram, chart badge, in-app purchase list, size, languages,
compatibility lines, capabilities, privacy labels, full version history,
"You Might Also Like", developer website.

Usage:
  python3 profiles_strength_02_appstore_pages.py <ids.tsv> <out.json> [storefronts]
    ids.tsv: "<key>\t<apple_id>" per line; storefronts default "us"
No iTunes Search / Lookup API calls are made.
"""
import json
import os
import re
import subprocess
import sys
import time

SHARED_CACHE = "/tmp/claude-0/s/464126820108/scratchpad/html"
MY_CACHE = "/tmp/claude-0/s/464126820108/scratchpad/raw/profiles_strength/appstore"
PAUSE = float(os.environ.get("APPSTORE_PAUSE", "5"))
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Safari/605.1.15")


def fetch(url, dest):
    r = subprocess.run(["curl", "-sS", "-L", "-m", "45", "-A", UA, "-o", dest,
                        "-w", "%{http_code}", url], capture_output=True, text=True)
    return (r.stdout or "").strip()


def text_of(x):
    if isinstance(x, dict):
        st = x.get("styledText") or {}
        if isinstance(st, dict) and st.get("rawText"):
            return re.sub(r"<[^>]+>", "", st["rawText"])
        if x.get("text") and isinstance(x["text"], str):
            return x["text"]
        if isinstance(x.get("text"), dict):
            return text_of(x["text"])
    return None


def parse(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    m = re.search(r'<script type="application/json" id="serialized-server-data">(.*?)</script>', s, re.S)
    if not m:
        return {"error": "no serialized-server-data"}
    d = json.loads(m.group(1))
    dd = d["data"][0]["data"]
    sm = dd.get("shelfMapping") or {}
    lock = dd.get("lockup") or {}
    res = {
        "title": dd.get("title"),
        "subtitle": lock.get("subtitle"),
        "bundle_id": lock.get("bundleId"),
        "editors_choice": lock.get("isEditorsChoice"),
        "platforms": dd.get("appPlatforms"),
        "developer": (dd.get("developerAction") or {}).get("title"),
        "canonical_url": dd.get("canonicalURL"),
        "mac_compatible_ios_binary": lock.get("isIOSBinaryMacOSCompatible"),
    }
    # ratings
    pr = (sm.get("productRatings") or {}).get("items") or []
    if pr:
        res["rating_avg"] = pr[0].get("ratingAverage")
        res["rating_count"] = pr[0].get("totalNumberOfRatings")
        res["rating_hist_5_to_1"] = [int(round(x)) for x in (pr[0].get("ratingCounts") or [])]
    # ribbon
    for it in (sm.get("informationRibbon") or {}).get("items") or []:
        if it.get("type") == "chartPosition":
            res["chart_badge"] = "#%s in %s" % ((it.get("content") or {}).get("position"), it.get("caption"))
        if it.get("type") == "editorsChoice":
            res["editors_choice_badge"] = True
    # information annotations
    for it in (sm.get("information") or {}).get("items") or []:
        t = it.get("title")
        if t in ("Seller", "Provider"):
            res["seller"] = it.get("summary")
        elif t == "Size":
            res["size"] = it.get("summary")
        elif t == "Category":
            res["category"] = it.get("summary")
        elif t == "Compatibility":
            res["compatibility_summary"] = it.get("summary")
            res["compatibility_lines"] = [x for x in (text_of(i) for i in it.get("items", [])) if x]
        elif t == "Languages":
            res["languages_summary"] = it.get("summary")
            res["languages_lines"] = [x for x in (text_of(i) for i in it.get("items", [])) if x]
        elif t == "Age Rating":
            res["age_rating"] = it.get("summary")
        elif t == "In-App Purchases":
            res["iap"] = [[i.get("leadingText"), i.get("trailingText")] for i in it.get("items", []) if i.get("$kind") == "textPair"]
        elif t == "Copyright":
            res["copyright"] = it.get("summary")
        elif t == "Price":
            res["price"] = it.get("summary")
    # capabilities
    res["capabilities"] = [it.get("title") for it in (sm.get("capabilities") or {}).get("items") or []]
    # privacy
    priv = {}
    for it in (sm.get("privacyTypes") or {}).get("items") or []:
        cats = [c.get("title") for c in it.get("categories", [])]
        for p in it.get("purposes", []) or []:
            cats += ["%s: %s" % (p.get("title"), ", ".join(c.get("title") for c in p.get("categories", [])))]
        priv[it.get("title")] = cats
    res["privacy"] = priv
    # version history
    mr = sm.get("mostRecentVersion") or {}
    vh = []
    sa = mr.get("seeAllAction") or {}
    for sh in ((sa.get("pageData") or {}).get("shelves") or []):
        for it in sh.get("items") or []:
            if it.get("$kind") == "TitledParagraph":
                vh.append({"version": it.get("primarySubtitle"), "date_raw": it.get("secondarySubtitle"), "notes": it.get("text")})
    if not vh:
        for it in mr.get("items") or []:
            vh.append({"version": (it.get("primarySubtitle") or "").replace("Version ", ""),
                       "date_raw": it.get("secondarySubtitle"), "notes": it.get("text")})
    for v in vh:
        mdt = re.match(r"\w{3} (\w{3}) (\d{2}) (\d{4})", v.get("date_raw") or "")
        if mdt:
            mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].index(mdt.group(1)) + 1
            v["date"] = "%s-%02d-%s" % (mdt.group(3), mon, mdt.group(2))
    res["version_history"] = vh
    # similar
    res["you_might_also_like"] = [it.get("title") for it in (sm.get("similarItems") or {}).get("items") or []]
    res["more_by_developer"] = [it.get("title") for it in (sm.get("moreByDeveloper") or {}).get("items") or []]
    # description
    de = (sm.get("description") or {}).get("items") or []
    if de:
        res["description"] = ((de[0].get("paragraph") or {}).get("text"))
    # media counts
    for k, v in sm.items():
        if k.startswith("product_media_") and v:
            res.setdefault("media_counts", {})[k.replace("product_media_", "").strip("_")] = len(v.get("items") or [])
    # developer website
    for it in (sm.get("notPurchasedLinks") or {}).get("items") or []:
        if it.get("text") == "Developer Website":
            try:
                res["developer_website"] = it["clickAction"]["actionMetrics"]["data"][0]["fields"]["actionUrl"]
            except Exception:
                pass
    # in-app events (best effort)
    evs = []
    for k, v in sm.items():
        if v and ("event" in k.lower()):
            for it in v.get("items") or []:
                evs.append(it.get("title") or (it.get("appEvent") or {}).get("title"))
    res["in_app_events"] = [e for e in evs if e]
    return res


def main():
    ids_file, out_file = sys.argv[1], sys.argv[2]
    sfs = (sys.argv[3] if len(sys.argv) > 3 else "us").split(",")
    os.makedirs(MY_CACHE, exist_ok=True)
    out = {}
    if os.path.exists(out_file):
        out = json.load(open(out_file, encoding="utf-8"))
    for line in open(ids_file, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, aid = line.split("\t")[:2]
        for sf in sfs:
            k = "%s|%s" % (key, sf)
            cand = [os.path.join(SHARED_CACHE, "%s_%s.html" % (aid, sf)),
                    os.path.join(MY_CACHE, "%s_%s.html" % (aid, sf))]
            path = next((c for c in cand if os.path.exists(c) and os.path.getsize(c) > 50000), None)
            src = "cache"
            if not path:
                path = cand[1]
                url = "https://apps.apple.com/%s/app/id%s" % (sf, aid)
                code = fetch(url, path)
                tries = 0
                while code in ("429", "403", "000", "503") and tries < 2:
                    tries += 1
                    time.sleep(60)
                    code = fetch(url, path)
                src = "fetched http %s" % code
                time.sleep(PAUSE)
                if code != "200":
                    out[k] = {"key": key, "id": aid, "storefront": sf, "error": src}
                    print(k, src, flush=True)
                    continue
            try:
                rec = parse(path)
            except Exception as e:  # noqa
                rec = {"error": "parse: %s" % e}
            rec.update({"key": key, "id": aid, "storefront": sf, "source": src,
                        "page_url": "https://apps.apple.com/%s/app/id%s" % (sf, aid),
                        "page_file_mtime": time.strftime("%Y-%m-%d", time.gmtime(os.path.getmtime(path)))})
            out[k] = rec
            print(k, src, rec.get("title"), "| versions:", len(rec.get("version_history") or []),
                  "| iap:", len(rec.get("iap") or []), "| platforms:", rec.get("platforms"), flush=True)
            json.dump(out, open(out_file, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
