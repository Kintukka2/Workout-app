#!/usr/bin/env python3
"""Match App Store and Google Play listings of the same product (cross-store registry, step 1).

Scope (the registry set)
  iOS      tier 1-2 apps of strength_tracker / ai_planner / programs_coaching in ios_apps_master.csv
           plus the 40 mass-market home-workout apps with the most US ratings
  Android  tier 1-2 apps of the same three segments in gp_apps_master.csv
           plus the 40 mass-market home-workout apps with the most installs
Each registry app is compared with EVERY app of the other store's master file and with the
listings fetched as spot checks (spot_check_listings_*.csv).

Signals (all store-reported fields; the judgement built on them is inference)
  bundle   iOS bundle id == Android package (case-insensitive)
  idstem   first two components of bundle id and package are equal and not generic
  domain   App Store seller URL and Play developer website share a non-generic domain
  dev      normalised developer / seller / legal-entity names are equal
  brand    the text before the first separator of both titles is equal (>= 4 characters)
  t        similarity of the normalised titles (difflib ratio, 0-1)
Automatic rule
  verified  bundle, or publisher evidence (idstem / domain / dev) with brand or t >= 0.70
  probable  publisher evidence with 0.50 <= t < 0.70
  (title-only look-alikes are never matched automatically)
Pairs are taken greedily, best score first, one listing per store.  xs_match_decisions.csv then
overrides: `reject` removes an automatic pair, `accept` forces a pair with its own confidence and
evidence, `note` attaches a remark to an unmatched app.

Outputs in ../cross_store
  gp_publisher_identity.csv      Play developer website domain + hashed legal-entity key (rebuilt when the raw cache exists)
  cross_store_match_table.csv    every registry app with its counterpart (or none), confidence, evidence,
                                 and how the result differs from android/gp_android_vs_ios_match.csv
Usage: python3 xs_01_match.py
"""
import hashlib
import json
import os
import sys

from xs_common import (GENERIC_DOMS, GENERIC_PREF, GP, GP_RAW_APPS, GYM_SEGMENTS, IOS, MM, OUT, brand, domain, id_prefix,
                       norm_dev, norm_title, num, read_csv, sim, write_csv)


def key(s):
    n = norm_dev(s)
    return hashlib.sha1(n.encode("utf-8")).hexdigest()[:12] if len(n) >= 3 else ""


def load_gp_identity(gp_ids):
    """Play developer website domain and hashed legal-entity key per app (no names, no addresses)."""
    path = os.path.join(OUT, "gp_publisher_identity.csv")
    if os.path.isdir(GP_RAW_APPS):
        rows = []
        for aid in gp_ids:
            p = os.path.join(GP_RAW_APPS, aid + ".json")
            if not os.path.exists(p):
                continue
            try:
                d = json.load(open(p, encoding="utf-8")).get("data") or {}
            except (ValueError, OSError):
                continue
            rows.append({"app_id": aid, "developer_website_domain": domain(d.get("developerWebsite") or ""),
                         "legal_entity_key": key(d.get("developerLegalName") or "")})
        write_csv(path, rows, ["app_id", "developer_website_domain", "legal_entity_key"])
    else:
        rows = read_csv(path)
        print("raw Play cache not found; using", os.path.basename(path))
    return {r["app_id"]: r for r in rows}


def prep_ios(rows, in_dataset):
    out = []
    for r in rows:
        out.append({
            "id": r["app_id"], "name": r["name"], "developer": r["developer"], "segment": r.get("segment", ""), "tier": r.get("tier", ""),
            "in_universe": r.get("in_universe", ""), "size": num(r.get("rating_count_us"), 0),
            "bl": (r.get("bundle_id") or "").lower(), "pref": id_prefix(r.get("bundle_id")),
            "dom": domain(r.get("seller_url") or "") if in_dataset else (r.get("seller_url_domain") or ""),
            "devkeys": {k for k in (key(r.get("developer")), key(r.get("seller"))) if k},
            "tn": norm_title(r["name"]), "brand": brand(r["name"]), "in_dataset": in_dataset})
    return out


def prep_gp(rows, ident, in_dataset):
    out = []
    for r in rows:
        i = ident.get(r["app_id"], {})
        out.append({
            "id": r["app_id"], "name": r["title"], "developer": r["developer"], "segment": r.get("segment", ""), "tier": r.get("tier", ""),
            "in_universe": r.get("in_universe", ""), "size": num(r.get("max_installs"), 0),
            "bl": r["app_id"].lower(), "pref": id_prefix(r["app_id"]),
            "dom": i.get("developer_website_domain", "") if in_dataset else (r.get("developer_website_domain") or ""),
            "devkeys": {k for k in (key(r.get("developer")), i.get("legal_entity_key", "")) if k},
            "tn": norm_title(r["title"]), "brand": brand(r["title"]), "in_dataset": in_dataset})
    return out


def signals(i, g):
    s = []
    if i["bl"] and i["bl"] == g["bl"]:
        s.append("bundle")
    elif i["pref"] and i["pref"] == g["pref"] and i["pref"] not in GENERIC_PREF:
        s.append("idstem")
    if i["dom"] and i["dom"] == g["dom"] and i["dom"] not in GENERIC_DOMS:
        s.append("domain")
    if i["devkeys"] & g["devkeys"]:
        s.append("dev")
    t = sim(i["tn"], g["tn"])
    if i["brand"] and i["brand"] == g["brand"] and len(i["brand"]) >= 4:
        s.append("brand")
    return s, t


def classify(s, t):
    pub = bool(set(s) & {"bundle", "idstem", "domain", "dev"})
    if "bundle" in s or (pub and ("brand" in s or t >= 0.70)):
        return "verified"
    if pub and t >= 0.50:
        return "probable"
    return "weak"


def score(s, t):
    return (3 * ("bundle" in s) + 2 * ("idstem" in s) + 2 * ("domain" in s) + 2 * ("dev" in s) + 1.5 * ("brand" in s) + 2 * t)


EVID = {"bundle": "bundle id = package id", "idstem": "same id stem", "domain": "same website domain",
        "dev": "same developer / legal-entity name", "brand": "same brand in title"}


def main():
    ios_master = read_csv(os.path.join(IOS, "ios_apps_master.csv"))
    gp_master = read_csv(os.path.join(GP, "gp_apps_master.csv"))
    ident = load_gp_identity([r["app_id"] for r in gp_master])
    I = prep_ios(ios_master, 1)
    G = prep_gp(gp_master, ident, 1)
    known_i, known_g = {a["id"] for a in I}, {a["id"] for a in G}
    I += [a for a in prep_ios(read_csv(os.path.join(OUT, "spot_check_listings_ios.csv")), 0) if a["id"] not in known_i]
    G += [a for a in prep_gp(read_csv(os.path.join(OUT, "spot_check_listings_gp.csv")), {}, 0) if a["id"] not in known_g]
    Ii, Gi = {a["id"]: a for a in I}, {a["id"]: a for a in G}

    def registry(apps, uni_flag):
        gym = [a for a in apps if a["in_dataset"] and a["in_universe"] == uni_flag and a["segment"] in GYM_SEGMENTS and a["tier"] in ("1", "2")]
        mm = sorted([a for a in apps if a["in_dataset"] and a["in_universe"] == uni_flag and a["segment"] == MM], key=lambda a: -a["size"])[:40]
        why = {a["id"]: "tier1_2_gym_segment" for a in gym}
        for a in mm:
            why[a["id"]] = "top40_massmarket"
        return why

    Si, Sg = registry(I, "1"), registry(G, "true")
    print(f"registry set: iOS {len(Si)} (gym {sum(v != 'top40_massmarket' for v in Si.values())}), "
          f"Google Play {len(Sg)} (gym {sum(v != 'top40_massmarket' for v in Sg.values())})")

    # ------------------------------------------------------------------ candidate pairs
    cand = {}
    for i in I:
        for g in G:
            if i["id"] not in Si and g["id"] not in Sg:
                continue
            # cheap prefilter before the title comparison
            if not (i["bl"] == g["bl"] or (i["pref"] and i["pref"] == g["pref"]) or (i["dom"] and i["dom"] == g["dom"])
                    or (i["devkeys"] & g["devkeys"]) or (i["brand"] and i["brand"] == g["brand"])):
                continue
            s, t = signals(i, g)
            c = classify(s, t)
            cand[(i["id"], g["id"])] = {"sig": s, "t": t, "cls": c, "score": score(s, t)}
    # ---------------------------------------------------------------- manual decisions
    dec_path = os.path.join(OUT, "xs_match_decisions.csv")
    decisions = read_csv(dec_path) if os.path.exists(dec_path) else []
    reject = {(d["ios_app_id"], d["gp_app_id"]) for d in decisions if d["action"] == "reject"}
    accept = [d for d in decisions if d["action"] == "accept"]
    notes_i = {d["ios_app_id"]: d for d in decisions if d["action"] == "note" and d["ios_app_id"]}
    notes_g = {d["gp_app_id"]: d for d in decisions if d["action"] == "note" and d["gp_app_id"]}
    pairs, used_i, used_g = [], set(), set()
    for d in accept:
        if d["ios_app_id"] not in Ii or d["gp_app_id"] not in Gi:
            print("WARNING decision refers to an unknown id:", d["ios_app_id"], d["gp_app_id"])
            continue
        c = cand.get((d["ios_app_id"], d["gp_app_id"]))
        if c is None:
            s, t = signals(Ii[d["ios_app_id"]], Gi[d["gp_app_id"]])
            c = {"sig": s, "t": t, "cls": classify(s, t), "score": score(s, t)}
        pairs.append((d["ios_app_id"], d["gp_app_id"], dict(c, confidence=d["confidence"], source="manual", note=d["evidence"])))
        used_i.add(d["ios_app_id"])
        used_g.add(d["gp_app_id"])
    for (i, g), c in sorted(cand.items(), key=lambda kv: -kv[1]["score"]):
        if c["cls"] == "weak" or (i, g) in reject or i in used_i or g in used_g:
            continue
        pairs.append((i, g, dict(c, confidence=c["cls"], source="auto", note="")))
        used_i.add(i)
        used_g.add(g)

    # ------------------------------------------------------ compare with the harvester's file
    old = {r["app_id"]: r for r in read_csv(os.path.join(GP, "gp_android_vs_ios_match.csv"))}
    rows = []

    def evidence(c):
        e = [EVID[x] for x in c["sig"]]
        e.append(f"title similarity {c['t']:.2f}")
        return "; ".join(e)

    def vs_old(gid, iid):
        o = old.get(gid)
        if o is None:
            return "", "", "app not in gp_android_vs_ios_match.csv"
        if o["ios_app_id"] == (iid or ""):
            return o["ios_match"], o["ios_app_id"], "same"
        if not o["ios_app_id"]:
            return o["ios_match"], "", "new (file had no iOS app)"
        if not iid:
            return o["ios_match"], o["ios_app_id"], "dropped (file's iOS app not accepted)"
        return o["ios_match"], o["ios_app_id"], "changed (different iOS app)"

    for i, g, c in pairs:
        a, b = Ii[i], Gi[g]
        om, oi, vo = vs_old(g, i)
        rows.append({"status": "matched", "confidence": c["confidence"], "decision_source": c["source"],
                     "ios_app_id": i, "ios_name": a["name"], "ios_developer": a["developer"], "ios_segment": a["segment"], "ios_tier": a["tier"],
                     "ios_in_registry_set": Si.get(i, ""), "ios_in_dataset": a["in_dataset"],
                     "gp_app_id": g, "gp_title": b["name"], "gp_developer": b["developer"], "gp_segment": b["segment"], "gp_tier": b["tier"],
                     "gp_in_registry_set": Sg.get(g, ""), "gp_in_dataset": b["in_dataset"],
                     "evidence": evidence(c), "note": c["note"], "harvester_match_type": om, "harvester_ios_app_id": oi, "vs_harvester_file": vo})
    for i in Si:
        if i in used_i:
            continue
        a = Ii[i]
        n = notes_i.get(i, {})
        rows.append({"status": "ios_unmatched", "confidence": "", "decision_source": "manual" if n else "auto",
                     "ios_app_id": i, "ios_name": a["name"], "ios_developer": a["developer"], "ios_segment": a["segment"], "ios_tier": a["tier"],
                     "ios_in_registry_set": Si[i], "ios_in_dataset": 1, "note": n.get("evidence", "")})
    for g in Sg:
        if g in used_g:
            continue
        b = Gi[g]
        n = notes_g.get(g, {})
        om, oi, vo = vs_old(g, "")
        rows.append({"status": "gp_unmatched", "confidence": "", "decision_source": "manual" if n else "auto",
                     "gp_app_id": g, "gp_title": b["name"], "gp_developer": b["developer"], "gp_segment": b["segment"], "gp_tier": b["tier"],
                     "gp_in_registry_set": Sg[g], "gp_in_dataset": 1, "note": n.get("evidence", ""),
                     "harvester_match_type": om, "harvester_ios_app_id": oi, "vs_harvester_file": vo})
    order = {"matched": 0, "ios_unmatched": 1, "gp_unmatched": 2}
    rows.sort(key=lambda r: (order[r["status"]], -(Ii[r["ios_app_id"]]["size"] if r.get("ios_app_id") else 0),
                             -(Gi[r["gp_app_id"]]["size"] if r.get("gp_app_id") else 0)))
    cols = ["status", "confidence", "decision_source", "ios_app_id", "ios_name", "ios_developer", "ios_segment", "ios_tier",
            "ios_in_registry_set", "ios_in_dataset", "gp_app_id", "gp_title", "gp_developer", "gp_segment", "gp_tier",
            "gp_in_registry_set", "gp_in_dataset", "evidence", "note", "harvester_match_type", "harvester_ios_app_id", "vs_harvester_file"]
    write_csv(os.path.join(OUT, "cross_store_match_table.csv"), rows, cols)
    from collections import Counter
    print("status:", dict(Counter(r["status"] for r in rows)))
    print("confidence:", dict(Counter(r["confidence"] for r in rows if r["status"] == "matched")))
    print("decision source of matched pairs:", dict(Counter(r["decision_source"] for r in rows if r["status"] == "matched")))
    print("vs harvester file (matched Android apps in that file):",
          dict(Counter(r["vs_harvester_file"] for r in rows if r["status"] == "matched" and r["harvester_match_type"] != "")))
    if "--review" in sys.argv:
        for r in rows:
            if r["status"] == "matched" and (r["confidence"] != "verified" or r["decision_source"] == "manual"):
                print(f"  {r['confidence']:9} {r['decision_source']:6} {r['ios_app_id']:>10} {r['ios_name'][:34]:34} | {r['gp_app_id'][:40]:40} {r['gp_title'][:30]:30} | {r['evidence']}")


if __name__ == "__main__":
    main()
