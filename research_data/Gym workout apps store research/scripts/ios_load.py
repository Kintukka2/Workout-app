#!/usr/bin/env python3
"""Loaders that turn the raw caches into plain Python rows (no network)."""
import glob

from ios_common import (CHART_DIR, COUNTRIES, KEYWORD_LIST, LOOKUP_DIR,
                        SEARCH_DIR, os, read_cache)

CHART_ORDER = ["top_free", "top_paid", "top_grossing"]


def load_charts():
    """-> (rows, feeds).  rows: one dict per chart entry; feeds: per-feed meta."""
    rows, feeds = [], []
    for cc in COUNTRIES:
        for chart in CHART_ORDER:
            for scope in ("health_fitness", "overall"):
                p = os.path.join(CHART_DIR, f"{cc}_{chart}_{scope}.json.gz")
                if not os.path.exists(p):
                    continue
                c = read_cache(p)
                m = c["_meta"]
                feeds.append(m)
                for rank, e in enumerate(c["body"]["entry"], 1):
                    cat = e.get("category", {}).get("attributes", {})
                    price = e.get("im:price", {}).get("attributes", {})
                    rows.append({
                        "country": cc, "chart": chart, "scope": scope, "rank": rank,
                        "app_id": int(e["id"]["attributes"]["im:id"]),
                        "name": e["im:name"]["label"].strip(),
                        "developer": e["im:artist"]["label"].strip(),
                        "genre_id": int(cat.get("im:id", 0) or 0),
                        "genre": cat.get("label", ""),
                        "price": price.get("amount", ""),
                        "currency": price.get("currency", ""),
                        "bundle_id": e["id"]["attributes"].get("im:bundleId", ""),
                        "release_date": e.get("im:releaseDate", {}).get("label", "")[:10],
                        "feed_updated": m.get("feed_updated", ""),
                        "fetched_at_utc": m["fetched_at_utc"],
                    })
    return rows, feeds


def load_search():
    """-> (rows, metas).  rows: one dict per (country, keyword, rank)."""
    rows, metas = [], []
    order = {k: i for i, k in enumerate(KEYWORD_LIST)}
    files = sorted(glob.glob(os.path.join(SEARCH_DIR, "*", "*.json.gz")))
    caches = [read_cache(p) for p in files]
    caches.sort(key=lambda c: (COUNTRIES.index(c["_meta"]["country"]), order[c["_meta"]["keyword"]]))
    for c in caches:
        m = c["_meta"]
        metas.append(m)
        rank = 0
        for r in c["body"]["results"]:
            if "trackId" not in r:
                continue
            rank += 1
            rows.append({
                "country": m["country"], "keyword": m["keyword"], "rank": rank,
                "app_id": int(r["trackId"]), "name": (r.get("trackName") or "").strip(),
                "developer": (r.get("artistName") or "").strip(),
                "primary_genre": r.get("primaryGenreName", ""),
                "rating_count": r.get("userRatingCount", ""),
                "avg_rating": r.get("averageUserRating", ""),
                "fetched_at_utc": m["fetched_at_utc"],
                "_rec": r,
            })
    return rows, metas


def load_lookup():
    """-> ({cc: {app_id: record}}, {cc: {app_id: fetched_at}}, metas)."""
    recs, when, metas = {}, {}, []
    for cc in COUNTRIES:
        recs[cc], when[cc] = {}, {}
        for p in sorted(glob.glob(os.path.join(LOOKUP_DIR, cc, "batch_*.json.gz"))):
            c = read_cache(p)
            metas.append(c["_meta"])
            for r in c["body"]["results"]:
                if r.get("trackId"):
                    recs[cc][int(r["trackId"])] = r
                    when[cc][int(r["trackId"])] = c["_meta"]["fetched_at_utc"]
    return recs, when, metas
