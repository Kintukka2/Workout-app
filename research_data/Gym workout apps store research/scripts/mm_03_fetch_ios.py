#!/usr/bin/env python3
"""App Store data for the mass-market publisher profiles (notes file 21).

Two public sources, nothing else:
  1. iTunes Lookup API  https://itunes.apple.com/lookup?id=<developer id>&entity=software&country=us&limit=200
     -> the developer's App Store portfolio (US storefront).
  2. App Store listing page  https://apps.apple.com/<cc>/app/id<app id>
     -> embedded JSON: subtitle, seller, size, languages, in-app purchases (names + prices),
        version history (up to 25 versions with dates), privacy labels, in-app events,
        rating histogram, "more by this developer".

No iTunes Search API calls.  Raw responses are cached outside the repo (MM_RAW_DIR); listing pages
already fetched today by the pricing job (SHARED_HTML_DIR) are reused and never refetched.
Politeness: one request every LOOKUP_PAUSE / PAGE_PAUSE seconds, back-off 60 s on 403 / 429.

Usage:
  python3 mm_03_fetch_ios.py developers            # portfolios for every configured developer id
  python3 mm_03_fetch_ios.py pages [id ...]        # listing pages (default: configured flagships)
  python3 mm_03_fetch_ios.py lookup <id,id> [cc]   # ad-hoc lookup of app ids (availability check)
Outputs (raw cache): ios_dev/<id>.json, appstore_pages/<id>_<cc>.html, appstore_pages_parsed.jsonl
"""
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mm_config import PUBLISHERS, RAW_DIR, SHARED_HTML_DIR  # noqa: E402

LOOKUP_PAUSE = float(os.environ.get("MM_LOOKUP_PAUSE", "2.0"))
PAGE_PAUSE = float(os.environ.get("MM_PAGE_PAUSE", "4.0"))
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 "
      "(KHTML, like Gecko) Version/17.0 Safari/605.1.15")
DEV_DIR = os.path.join(RAW_DIR, "ios_dev")
PAGE_DIR = os.path.join(RAW_DIR, "appstore_pages")
PARSED = os.path.join(RAW_DIR, "appstore_pages_parsed.jsonl")

# extra developer ids read for linkage checks (store-reported seller URLs / titles)
EXTRA_DEV_IDS = {
    896501517: "ABISHKKING LIMITED.", 1850146775: "Takalogy Limited", 1687443479: "Simple Health",
    983693693: "Yoga Buddhi Co.", 1569375573: "MONTIBUS LTD", 1274051421: "Luni",
    1698355411: "EXTRAMILE LIMITED", 1472196408: "Nexoft Yazilim Limited Sirketi",
    1667269366: "Zing Coach Inc.", 1849593778: "EXPOLEAP PTE. LTD.",
}
DROP = ("screenshotUrls", "ipadScreenshotUrls", "appletvScreenshotUrls", "supportedDevices",
        "artworkUrl60", "artworkUrl100", "advisories", "features", "isGameCenterEnabled",
        "kind", "wrapperType", "isVppDeviceBasedLicensingEnabled", "genreIds")


def curl(url, dest=None, accept_json=False):
    cmd = ["curl", "-sS", "-L", "-m", "60", "-A", UA, "-w", "\n%{http_code}"]
    if dest:
        cmd = ["curl", "-sS", "-L", "-m", "60", "-A", UA, "-o", dest, "-w", "%{http_code}"]
    r = subprocess.run(cmd + [url], capture_output=True, text=True)
    if dest:
        return (r.stdout or "").strip(), None
    body, _, code = (r.stdout or "").rpartition("\n")
    return code.strip(), body


def polite(url, dest=None, pause=2.0):
    for attempt in range(4):
        code, body = curl(url, dest)
        if code in ("403", "429", "503", "000"):
            time.sleep(60 * (attempt + 1))
            continue
        time.sleep(pause)
        return code, body
    return code, body


def fetch_developers():
    os.makedirs(DEV_DIR, exist_ok=True)
    ids = {}
    for p in PUBLISHERS:
        for i in p.get("ios_dev_ids", []):
            ids[i] = p["name"]
    ids.update(EXTRA_DEV_IDS)
    for dev_id, name in ids.items():
        dest = os.path.join(DEV_DIR, "%s.json" % dev_id)
        if os.path.exists(dest):
            d = json.load(open(dest, encoding="utf-8"))
            print("cached", dev_id, name, d.get("n_apps"))
            continue
        url = "https://itunes.apple.com/lookup?id=%s&entity=software&country=us&limit=200" % dev_id
        code, body = polite(url, pause=LOOKUP_PAUSE)
        rec = {"developer_id": dev_id, "label": name, "http": code, "country": "us",
               "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "apps": []}
        if code == "200":
            try:
                res = json.loads(body).get("results", [])
            except Exception as e:  # noqa
                res = []
                rec["error"] = "json %s" % e
            for x in res:
                if x.get("wrapperType") == "artist":
                    rec["artist_name"] = x.get("artistName")
                    continue
                for k in DROP:
                    x.pop(k, None)
                rec["apps"].append(x)
        rec["n_apps"] = len(rec["apps"])
        json.dump(rec, open(dest, "w", encoding="utf-8"), ensure_ascii=False)
        print(code, dev_id, name, rec.get("artist_name"), rec["n_apps"], flush=True)


def lookup(ids, cc="us"):
    url = "https://itunes.apple.com/lookup?id=%s&country=%s" % (ids, cc)
    code, body = polite(url, pause=LOOKUP_PAUSE)
    out = []
    if code == "200":
        for x in json.loads(body).get("results", []):
            out.append({k: x.get(k) for k in ("trackId", "trackName", "artistName", "artistId", "sellerName",
                                               "sellerUrl", "userRatingCount", "averageUserRating",
                                               "releaseDate", "currentVersionReleaseDate", "primaryGenreName",
                                               "bundleId", "languageCodesISO2A")})
    return code, out


# ---------------------------------------------------------------------------------------------
# listing page parser
# ---------------------------------------------------------------------------------------------
def parse_page(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    res = {}
    m = re.search(r'<script type="application/json" id="serialized-server-data">(.*?)</script>', s, re.S)
    if not m:
        return {"error": "no serialized-server-data"}
    try:
        d = json.loads(m.group(1))
        dd = d["data"][0]["data"]
    except Exception as e:  # noqa
        return {"error": "json: %s" % e}
    lock = dd.get("lockup") or {}
    res["title"] = dd.get("title")
    res["subtitle"] = lock.get("subtitle")
    res["bundle_id"] = lock.get("bundleId")
    res["editors_choice"] = lock.get("isEditorsChoice")
    dev = dd.get("developerAction") or {}
    res["developer"] = dev.get("title")
    murl = re.search(r"/developer/[^/]*/id(\d+)", json.dumps(dev))
    res["developer_id"] = murl.group(1) if murl else None
    odp = lock.get("offerDisplayProperties") or {}
    res["has_iap_flag"] = odp.get("hasInAppPurchases")
    res["has_external_purchases_flag"] = odp.get("hasExternalPurchases")
    sm = dd.get("shelfMapping") or {}
    # information shelf
    info = (sm.get("information") or {}).get("items") or []
    for a in info:
        t = a.get("title")
        if t in ("Seller", "Provider"):
            res["seller"] = a.get("summary")
        elif t == "Size":
            res["size"] = a.get("summary")
        elif t == "Category":
            res["category"] = a.get("summary")
        elif t == "Languages":
            res["languages_summary"] = a.get("summary")
            try:
                raw = a["items"][0]["linkableText"]["styledText"]["rawText"]
                res["languages"] = [x.strip() for x in raw.split(",")]
            except Exception:  # noqa
                # single-language listings carry only the summary (e.g. "English")
                res["languages"] = [a.get("summary")] if a.get("summary") else []
        elif t == "Age Rating":
            res["age_rating"] = a.get("summary")
        elif t == "In-App Purchases":
            res["iap"] = [[it.get("leadingText"), it.get("trailingText")] for it in a.get("items", [])
                          if it.get("leadingText")]
        elif t == "Copyright":
            res["copyright"] = a.get("summary")
        elif t == "Compatibility":
            txt = json.dumps(a)
            res["has_watch_app"] = "Apple Watch" in txt
    # ratings
    pr = ((sm.get("productRatings") or {}).get("items") or [{}])[0]
    res["rating_average"] = pr.get("ratingAverage")
    res["rating_count"] = pr.get("totalNumberOfRatings")
    res["rating_counts_5_to_1"] = pr.get("ratingCounts")
    # version history
    mrv = sm.get("mostRecentVersion") or {}
    vh = []
    try:
        items = mrv["seeAllAction"]["pageData"]["shelves"][0]["items"]
    except Exception:  # noqa
        items = mrv.get("items") or []
    for it in items:
        ver = (it.get("primarySubtitle") or "").replace("Version ", "")
        date = it.get("secondarySubtitle") or ""
        md = re.match(r"\w{3} (\w{3}) (\d{2}) (\d{4})", date)
        iso = None
        if md:
            mon = dict(Jan=1, Feb=2, Mar=3, Apr=4, May=5, Jun=6, Jul=7, Aug=8, Sep=9, Oct=10, Nov=11, Dec=12)[md.group(1)]
            iso = "%s-%02d-%s" % (md.group(3), mon, md.group(2))
        vh.append({"version": ver, "date": iso, "notes": (it.get("text") or "")[:400]})
    res["version_history"] = vh
    # privacy labels
    priv = {}
    for it in (sm.get("privacyTypes") or {}).get("items") or []:
        priv[it.get("identifier")] = [c.get("title") for c in it.get("categories") or []]
    res["privacy"] = priv
    # in-app events
    ev = []
    for it in (sm.get("appEvents") or {}).get("items") or []:
        ev.append({"title": it.get("title"), "kind": it.get("kind"), "start": (it.get("startDate") or "")[:10],
                   "end": (it.get("endDate") or "")[:10]})
    res["events"] = ev
    # more by developer
    more = []
    for it in (sm.get("moreByDeveloper") or {}).get("items") or []:
        if it.get("title"):
            more.append({"id": it.get("adamId"), "title": it.get("title"), "subtitle": it.get("subtitle")})
    res["more_by_developer"] = more
    # description (first 1,500 chars) and featured review titles only (no reviewer names)
    desc = (sm.get("description") or {}).get("items") or []
    try:
        txt = json.dumps(desc)
        mt = re.search(r'"rawText": ?"(.*?)(?<!\\)"', txt)
        res["description_head"] = json.loads('"%s"' % mt.group(1))[:1500] if mt else None
    except Exception:  # noqa
        res["description_head"] = None
    return res


def fetch_pages(ids, ccs=("us",)):
    os.makedirs(PAGE_DIR, exist_ok=True)
    done = set()
    if os.path.exists(PARSED):
        for line in open(PARSED, encoding="utf-8"):
            try:
                r = json.loads(line)
                if r.get("http") == "200" and "error" not in r:
                    done.add((str(r["id"]), r["storefront"]))
            except Exception:  # noqa
                pass
    with open(PARSED, "a", encoding="utf-8") as out:
        for aid in ids:
            for cc in ccs:
                if (str(aid), cc) in done:
                    continue
                shared = os.path.join(SHARED_HTML_DIR, "%s_%s.html" % (aid, cc))
                dest = os.path.join(PAGE_DIR, "%s_%s.html" % (aid, cc))
                source = "fetched"
                code = "200"
                if os.path.exists(dest) and os.path.getsize(dest) > 50000:
                    source = "own_cache"
                elif os.path.exists(shared) and os.path.getsize(shared) > 50000:
                    dest = shared
                    source = "shared_cache"
                else:
                    code, _ = polite("https://apps.apple.com/%s/app/id%s" % (cc, aid), dest, pause=PAGE_PAUSE)
                rec = {"id": str(aid), "storefront": cc, "http": code, "source": source,
                       "url": "https://apps.apple.com/%s/app/id%s" % (cc, aid),
                       "fetched": time.strftime("%Y-%m-%d", time.gmtime())}
                if code == "200":
                    rec.update(parse_page(dest))
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
                out.flush()
                print(aid, cc, code, source, rec.get("title"), "|", rec.get("seller"), "| iap", len(rec.get("iap") or []),
                      "| versions", len(rec.get("version_history") or []), flush=True)


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "developers"
    if mode == "developers":
        fetch_developers()
    elif mode == "pages":
        ids = [int(x) for x in sys.argv[2:]] if len(sys.argv) > 2 else None
        if not ids:
            ids = []
            for p in PUBLISHERS:
                for i in p.get("flag_ios", []):
                    if i not in ids:
                        ids.append(i)
        fetch_pages(ids)
    elif mode == "lookup":
        cc = sys.argv[3] if len(sys.argv) > 3 else "us"
        code, out = lookup(sys.argv[2], cc)
        print(code)
        for o in out:
            print(json.dumps(o, ensure_ascii=False))


if __name__ == "__main__":
    main()
