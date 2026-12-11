#!/usr/bin/env python3
"""Stratified reading sample for the strength-tracker review job (notes 14).

The brief allows at most 60 reviews per app to be READ (truncated to 400
characters): the most helpful and the longest critical ones, the most helpful
positive ones, and the newest.  This script draws that sample deterministically
from the corpus (US storefront of the App Store + Google Play), writes

  ../reviews/trackers/reading_sample_trackers.csv   which reviews were read (rid, app, store, stratum; no text)
  <scratch>/sample_<nn>_<app>.txt                   the truncated texts for reading (scratch, not in the repo)
  <scratch>/distinctive_terms.txt                   log-odds term lists per app (scratch), used to steer reading

Strata per app (split evenly between the two stores when the app is in both):
  critical_helpful   1-2 star, most thumbs-up (Google Play) / helpful votes (App Store), ties by length
  critical_longest   1-2 star (3 star if needed), longest text, not yet picked
  positive_helpful   4-5 star, most thumbs-up / helpful votes, ties by length
  newest             newest reviews with at least 60 characters, any rating, not yet picked
Sizes: 56 reviews for the five highest-priority apps (26 / 12 / 18), 44 for the others (20 / 10 / 14).
"""
import collections
import csv
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reviews_trackers_lib import APP_ORDER, OUT_DIR, load_corpus  # noqa: E402

SCRATCH = os.environ.get("REVIEWS_SCRATCH", "/tmp/claude-0/s/464126820108/scratchpad/reviews_trackers_work/sample")
TRUNC = 400
STOP = set("""a an the and or but if then so of to in on at for with from by as is are was were be been being am do does did done have has had having i me my mine we us our you your
it its this that these those they them their he she his her not no yes just very really also too can could would should will shall may might must there here when where what which who
how why than into out up down over under again more most some any all each every other such only own same about after before while during because until both few many much lot lots
get got getting use used using app apps one two would ive im dont doesnt cant its thats youre theyre isnt wasnt didnt wont ill id like even still now well make makes made way thing
things something anything everything time times day days week weeks month months year years gym workout workouts work exercise exercises""".split())


def helpful_score(r):
    return (r.get("thumbs_up") or 0)


def tokens(text):
    return [t for t in re.findall(r"[a-z][a-z0-9']+", (text or "").lower()) if len(t) > 1]


def grams(text):
    toks = [t.replace("'", "") for t in tokens(text)]
    out = set(t for t in toks if t not in STOP and len(t) > 2)
    for a, b in zip(toks, toks[1:]):
        if a in STOP and b in STOP:
            continue
        out.add(a + " " + b)
    return out


def log_odds(target_docs, ref_docs, top=28, min_df=4):
    """Document-frequency log-odds ratio with a Dirichlet prior (Monroe et al. style z-score)."""
    ct, cr = collections.Counter(), collections.Counter()
    for d in target_docs:
        ct.update(d)
    for d in ref_docs:
        cr.update(d)
    nt, nr = max(len(target_docs), 1), max(len(ref_docs), 1)
    out = []
    for g, a in ct.items():
        if a < min_df:
            continue
        b = cr.get(g, 0)
        pa, pb = (a + 0.5) / (nt + 1.0), (b + 0.5) / (nr + 1.0)
        lo = math.log(pa / (1 - pa)) - math.log(pb / (1 - pb))
        var = 1.0 / (a + 0.5) + 1.0 / (b + 0.5)
        out.append((lo / math.sqrt(var), g, a, b))
    out.sort(reverse=True)
    # drop unigrams that are part of a higher-ranked bigram to save space
    seen, res = [], []
    for z, g, a, b in out:
        if any(g in s.split() for s in seen if " " in s):
            continue
        seen.append(g)
        res.append(f"{g} ({a})")
        if len(res) >= top:
            break
    return res


def pick(pool, n, key, chosen):
    out = []
    for r in sorted(pool, key=key):
        if r["rid"] in chosen:
            continue
        out.append(r)
        chosen.add(r["rid"])
        if len(out) >= n:
            break
    return out


def main():
    rows = [r for r in load_corpus() if r["country"] == "us" and (r.get("text") or "").strip()]
    os.makedirs(SCRATCH, exist_ok=True)
    by_app = collections.defaultdict(list)
    for r in rows:
        by_app[r["app"]].append(r)
    sample_rows = []
    all_docs = {}
    for r in rows:
        if r["_core"]:
            all_docs[r["rid"]] = grams(r["_full"])
    terms_out = []
    for app in sorted(by_app, key=APP_ORDER.get):
        big = APP_ORDER[app] <= 5
        n_crit, n_pos, n_new = (26, 12, 18) if big else (20, 10, 14)
        stores = sorted({r["store"] for r in by_app[app]})
        chosen = set()
        picked = []
        for si, st in enumerate(stores):
            g = [r for r in by_app[app] if r["store"] == st]
            share = lambda n: (n // len(stores)) + (1 if si < n % len(stores) else 0)  # noqa: E731
            low = [r for r in g if r["rating"] <= 2]
            if len(low) < share(n_crit):
                low = [r for r in g if r["rating"] <= 3]
            high = [r for r in g if r["rating"] >= 4]
            k_help = share(n_crit) // 2
            a = pick(low, k_help, lambda r: (-helpful_score(r), -len(r["text"])), chosen)
            b = pick(low, share(n_crit) - len(a), lambda r: (-len(r["text"]),), chosen)
            c = pick(high, share(n_pos), lambda r: (-helpful_score(r), -len(r["text"])), chosen)
            d = pick([r for r in g if len(r["text"]) >= 60 and r["_recent"]], share(n_new), lambda r: (-r["_dt"].timestamp(),), chosen)
            for stratum, lst in (("critical_helpful", a), ("critical_longest", b), ("positive_helpful", c), ("newest", d)):
                for r in lst:
                    picked.append((stratum, r))
        fn = os.path.join(SCRATCH, f"sample_{APP_ORDER[app]:02d}_{re.sub(r'[^A-Za-z0-9]+', '_', app)[:30]}.txt")
        with open(fn, "w", encoding="utf-8") as f:
            f.write(f"### {app} — {len(picked)} reviews (US; texts cut at {TRUNC} chars)\n")
            for i, (stratum, r) in enumerate(picked, 1):
                st = "iOS" if r["store"] == "app_store" else "GP"
                body = r["_full"] if r["store"] == "app_store" else r["text"]
                body = re.sub(r"\s+", " ", body).strip()
                cut = body[:TRUNC] + ("…" if len(body) > TRUNC else "")
                rep = " | dev-reply" if r.get("developer_reply") else ""
                f.write(f"[{i}] {st} {r['date'][:10]} {r['rating']}★ v{r.get('version') or '?'} +{r.get('thumbs_up') or 0} {stratum} #{r['rid']}{rep}\n{cut}\n")
                sample_rows.append({"app": app, "store": r["store"], "country": r["country"], "date": r["date"][:10], "rating": r["rating"], "stratum": stratum,
                                    "rid": r["rid"], "chars_in_review": len(body), "read_truncated_at_400": len(body) > TRUNC})
        # distinctive terms (core union): low vs high inside the app, and app vs all other apps
        core = [r for r in by_app[app] if r["_core"]]
        low_d = [all_docs[r["rid"]] for r in core if r["rating"] <= 2]
        high_d = [all_docs[r["rid"]] for r in core if r["rating"] >= 4]
        other_d = [all_docs[r["rid"]] for r in rows if r["_core"] and r["app"] != app]
        app_d = [all_docs[r["rid"]] for r in core]
        terms_out.append(f"## {app} (core n={len(core)}, low n={len(low_d)}, high n={len(high_d)})\n"
                         f"LOW vs high: {', '.join(log_odds(low_d, high_d))}\n"
                         f"HIGH vs low: {', '.join(log_odds(high_d, low_d, top=22))}\n"
                         f"APP vs other apps: {', '.join(log_odds(app_d, other_d, top=30, min_df=6))}\n")
    with open(os.path.join(SCRATCH, "distinctive_terms.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(terms_out))
    out = os.path.join(OUT_DIR, "reading_sample_trackers.csv")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(sample_rows[0].keys()))
        w.writeheader()
        w.writerows(sample_rows)
    print(f"wrote {len(sample_rows)} sample rows -> {out}; texts in {SCRATCH}")
    c = collections.Counter(r["app"] for r in sample_rows)
    print({a: c[a] for a in sorted(c, key=APP_ORDER.get)})


if __name__ == "__main__":
    main()
