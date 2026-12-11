#!/usr/bin/env python3
"""Parse cached public App Store listing pages (apps.apple.com/us/app/id<ID>) for the
30-app feature-matrix set and write one compact JSON dossier per app.

Extracted from the JSON embedded in the page (script#serialized-server-data):
title, subtitle, description, platform shelves (iPhone / iPad / Apple Watch / Mac /
Apple TV / Vision / iMessage screenshots), "Information" annotations (compatibility,
languages, in-app purchases, size, seller), privacy labels, Editors' Choice flag and
the full version history (version, date, release notes).

No network access: pages must already be in the cache directory
(<html_dir>/<app_id>_us.html). Usage:
  python3 features_01_parse_appstore_listings.py <ids.tsv> <html_dir> <out_dir>
    ids.tsv : lines of "<key>\t<apple_id>"
"""
import json
import os
import re
import sys


def load(path):
    s = open(path, encoding="utf-8", errors="replace").read()
    m = re.search(
        r'<script type="application/json" id="serialized-server-data">(.*?)</script>',
        s, re.S)
    if not m:
        return None
    d = json.loads(m.group(1))
    try:
        return d["data"][0]["data"]
    except Exception:
        return d[0]["data"]


def texts(o, keys=("text", "title", "summary", "leadingText", "trailingText")):
    out = []
    if isinstance(o, dict):
        for k, v in o.items():
            if k in keys and isinstance(v, str) and v.strip():
                out.append(v.strip())
            else:
                out.extend(texts(v, keys))
    elif isinstance(o, list):
        for v in o:
            out.extend(texts(v, keys))
    return out


def find_all(o, pred, acc):
    if isinstance(o, dict):
        if pred(o):
            acc.append(o)
        for v in o.values():
            find_all(v, pred, acc)
    elif isinstance(o, list):
        for v in o:
            find_all(v, pred, acc)
    return acc


def parse(dd):
    res = {}
    res["title"] = dd.get("title")
    lock = dd.get("lockup") or {}
    res["subtitle"] = lock.get("subtitle")
    res["bundle_id"] = lock.get("bundleId")
    res["rating"] = lock.get("rating")
    res["editors_choice"] = lock.get("isEditorsChoice")
    res["ios_binary_runs_on_mac"] = lock.get("isIOSBinaryMacOSCompatible")
    res["canonical_url"] = dd.get("canonicalURL")
    res["app_platforms"] = dd.get("appPlatforms")
    sm = dd.get("shelfMapping") or {}
    res["media_shelves"] = sorted(
        k for k in sm if k.startswith("product_media_") and sm.get(k))
    # description
    desc = sm.get("description") or {}
    items = desc.get("items") or []
    d_txt = None
    for it in items:
        for k in ("paragraph", "description", "text"):
            v = it.get(k) if isinstance(it, dict) else None
            if isinstance(v, dict):
                v = v.get("rawText") or v.get("text")
            if isinstance(v, str) and len(v) > 50:
                d_txt = v
                break
    if d_txt is None:
        c = [t for t in texts(desc, ("rawText", "text")) if len(t) > 200]
        d_txt = max(c, key=len) if c else None
    res["description"] = d_txt
    # information annotations
    info = sm.get("information") or {}
    ann = {}
    for it in info.get("items") or []:
        if not isinstance(it, dict):
            continue
        title = it.get("title")
        vals = []
        if it.get("summary"):
            vals.append(it["summary"])
        for sub in it.get("items") or []:
            if isinstance(sub, dict):
                if sub.get("$kind") == "textPair":
                    vals.append("%s: %s" % (sub.get("leadingText"), sub.get("trailingText")))
                else:
                    vals.extend(texts(sub, ("text", "heading", "leadingText", "trailingText")))
        ann[title] = vals
    res["information"] = ann
    # ribbon badges
    rib = sm.get("informationRibbon") or {}
    res["ribbon"] = [
        " | ".join(x for x in (it.get("heading"), it.get("content") if isinstance(it.get("content"), str) else None,
                               it.get("caption")) if x)
        for it in (rib.get("items") or []) if isinstance(it, dict)]
    # privacy
    priv = sm.get("privacyTypes") or {}
    res["privacy"] = []
    for it in priv.get("items") or []:
        if isinstance(it, dict):
            cats = [c.get("title") for c in (it.get("categories") or []) if isinstance(c, dict)]
            res["privacy"].append({"type": it.get("title"), "categories": cats})
    # version history: mostRecentVersion.seeAllAction.pageData.shelves[*].items
    # (TitledParagraph: text = release notes, primarySubtitle = version,
    #  secondarySubtitle = release timestamp). The page carries the latest 25 versions.
    hist = []
    mrv = sm.get("mostRecentVersion") or {}
    page = ((mrv.get("seeAllAction") or {}).get("pageData") or {})
    for sh in page.get("shelves") or []:
        for it in sh.get("items") or []:
            if isinstance(it, dict) and it.get("$kind") == "TitledParagraph":
                raw = it.get("secondarySubtitle") or ""
                m = re.match(r"\w{3} (\w{3}) (\d{2}) (\d{4})", raw)
                date = raw
                if m:
                    mon = {"Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6, "Jul": 7,
                           "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12}[m.group(1)]
                    date = "%s-%02d-%s" % (m.group(3), mon, m.group(2))
                hist.append({"version": it.get("primarySubtitle"), "date": date,
                             "notes": it.get("text")})
    if not hist:
        for it in mrv.get("items") or []:
            if isinstance(it, dict):
                hist.append({"version": it.get("primarySubtitle"),
                             "date": it.get("secondarySubtitle"), "notes": it.get("text")})
    res["version_history"] = hist
    return res


def main():
    ids_file, html_dir, out_dir = sys.argv[1:4]
    os.makedirs(out_dir, exist_ok=True)
    for line in open(ids_file, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, aid = line.split("\t")[:2]
        p = os.path.join(html_dir, "%s_us.html" % aid)
        if not os.path.exists(p):
            print("MISSING", key, aid)
            continue
        dd = load(p)
        if dd is None:
            print("NOJSON", key, aid)
            continue
        res = parse(dd)
        res["key"] = key
        res["app_id"] = aid
        res["source_url"] = "https://apps.apple.com/us/app/id%s" % aid
        json.dump(res, open(os.path.join(out_dir, "%s.json" % key), "w", encoding="utf-8"),
                  ensure_ascii=False, indent=1)
        print(key, aid, "| desc", len(res["description"] or ""), "| versions",
              len(res["version_history"]), "| media", ",".join(
                  m.replace("product_media_", "").strip("_") for m in res["media_shelves"]),
              "| info", list(res["information"].keys()))


if __name__ == "__main__":
    main()
