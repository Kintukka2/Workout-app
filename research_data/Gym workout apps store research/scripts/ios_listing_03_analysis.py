#!/usr/bin/env python3
"""Step 3 of the iOS listing teardown (data as of 11 December 2026).

Reads the datasets written by ios_listing_02_parse.py and computes the summary
tables (../ios_listing/summary_*.csv). A markdown digest of all tables is
written to the path given as the first argument (default: scratch folder), for
use when drafting the notes.

All figures are computed from what the public App Store listing pages showed on
11 Dec 2026. The only inferred quantity is the billing period of an in-app
purchase (see ios_iap_prices.csv, column period_basis).
"""
import csv
import datetime as dt
import gzip
import json
import os
import re
import sys
from collections import Counter, defaultdict

import numpy as np
import pandas as pd

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(SCRIPTS_DIR, "..", "ios_listing"))
DIGEST = sys.argv[1] if len(sys.argv) > 1 else (
    "/tmp/claude-0/s/464126820108/scratchpad/ios_listing_work/analysis_digest.md")
AS_OF = pd.Timestamp("2026-12-11")
YEAR_AGO = AS_OF - pd.Timedelta(days=365)
SEG_ORDER = ["strength_tracker", "ai_planner", "programs_coaching",
             "massmarket_home_workout", "gym_chain_member",
             "coaching_platform_b2b", "wearable_platform_equipment"]
SEG_SHORT = {"strength_tracker": "Strength tracker", "ai_planner": "AI planner",
             "programs_coaching": "Programs / coaching",
             "massmarket_home_workout": "Mass-market home", "gym_chain_member": "Gym chain",
             "coaching_platform_b2b": "Coaching platform (B2B)",
             "wearable_platform_equipment": "Wearable / equipment"}
PERIODS = ["weekly", "monthly", "quarterly", "semiannual", "annual", "lifetime"]
# ECB euro reference rates of 10 Dec 2026 (latest published on the collection day)
ECB = {"USD": 1.0855, "GBP": 0.83418, "AUD": 1.6486}
FX_AUD_PER_USD = ECB["AUD"] / ECB["USD"]
FX_GBP_PER_USD = ECB["GBP"] / ECB["USD"]

digest = []


def out(text=""):
    digest.append(text)


def md_table(df, floatfmt="%.2f", index=False):
    d = df.reset_index() if index else df
    cols = [str(c) for c in d.columns]
    lines = ["| " + " | ".join(cols) + " |", "|" + "|".join(["---"] * len(cols)) + "|"]
    for _, r in d.iterrows():
        cells = []
        for v in r.values:
            if isinstance(v, (float, np.floating)):
                cells.append("" if np.isnan(v) else (floatfmt % v))
            else:
                cells.append(str(v))
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)


def save(df, name, index=False):
    path = os.path.join(OUT_DIR, name)
    df.to_csv(path, index=index)
    return path


def seg_sorted(df, col="segment"):
    df = df.copy()
    df["_o"] = df[col].map({s: i for i, s in enumerate(SEG_ORDER)}).fillna(99)
    return df.sort_values("_o").drop(columns="_o")


def pct(x):
    return round(100.0 * x, 1)


def mode_list(values, k=3):
    c = Counter(values)
    return "; ".join("%.2f (%d)" % (p, n) for p, n in c.most_common(k))


# ==========================================================================
td = pd.read_csv(os.path.join(OUT_DIR, "ios_listing_teardown.csv"), dtype={"app_id": str, "developer_id": str})
iap = pd.read_csv(os.path.join(OUT_DIR, "ios_iap_prices.csv"), dtype={"app_id": str})
ver = pd.read_csv(os.path.join(OUT_DIR, "ios_version_history.csv"), dtype={"app_id": str, "version": str})
prv = pd.read_csv(os.path.join(OUT_DIR, "ios_privacy_labels.csv"), dtype={"app_id": str})
prvd = pd.read_csv(os.path.join(OUT_DIR, "ios_privacy_labels_detail.csv"), dtype={"app_id": str})
prom = pd.read_csv(os.path.join(OUT_DIR, "ios_promoted_iap.csv"), dtype={"app_id": str})
appset = pd.read_csv(os.path.join(OUT_DIR, "ios_listing_app_set.csv"), dtype={"app_id": str})
# all summary statistics describe the US storefront; the two apps that are not
# sold in the US (GB fallback page) stay in the datasets but out of the statistics
ver = ver[ver.source_country == "us"].copy()
prv = prv[prv.source_country == "us"].copy()
prvd = prvd[prvd.source_country == "us"].copy()

ok = td[td.fetch_status == "ok"].copy()
us = ok[ok.country == "us"].copy()
n_us = len(us)

out("# iOS listing teardown — analysis digest (as of 11 Dec 2026)\n")

# --------------------------------------------------------------------------
# 0. Coverage
# --------------------------------------------------------------------------
cov = td.groupby(["country", "fetch_status"]).size().unstack(fill_value=0)
out("## 0. Coverage\n")
out(md_table(cov, index=True))
cov_seg = (td[td.country == "us"].assign(ok=lambda d: (d.fetch_status == "ok").astype(int))
           .groupby("segment").agg(apps=("app_id", "count"), us_pages_ok=("ok", "sum")))
loc = td[td.country.isin(["au", "gb"])].assign(ok=lambda d: (d.fetch_status == "ok").astype(int))
cov_seg["au_pages_ok"] = loc[loc.country == "au"].groupby("segment").ok.sum()
cov_seg["gb_pages_ok"] = loc[loc.country == "gb"].groupby("segment").ok.sum()
cov_seg = seg_sorted(cov_seg.fillna(0).astype(int).reset_index())
out("\n" + md_table(cov_seg))
save(cov_seg, "summary_coverage.csv")
missing = td[td.fetch_status != "ok"][["app_id", "country", "universe_name", "segment", "fetch_status", "http_status"]]
out("\nPages without data:\n" + md_table(missing))

# --------------------------------------------------------------------------
# 1. In-app purchases
# --------------------------------------------------------------------------
out("\n## 1. In-app purchases\n")
iu = iap[iap.country == "us"].copy()
apps_with_iap = iu.app_id.nunique()
out("US apps with an In-App Purchases list on the page: %d of %d; SKU rows: %d" % (apps_with_iap, n_us, len(iu)))
basis = iu.groupby(["inferred_period", "period_basis"]).size().reset_index(name="sku_rows")
out("\nPeriod inference coverage (US rows):\n" + md_table(basis.sort_values("sku_rows", ascending=False)))
known_share = (iu.inferred_period != "unknown").mean()
out("\nShare of US SKU rows with a period: %.1f%%" % (100 * known_share))

# SKUs per app
per_app = iu.groupby("app_id").agg(
    n_skus=("iap_name", "size"), n_distinct_names=("iap_name", "nunique"),
    n_distinct_prices=("price", "nunique")).reset_index()
per_app = per_app.merge(us[["app_id", "title", "segment", "tier", "rating_count", "has_iap_flag"]], on="app_id", how="right")
per_app[["n_skus", "n_distinct_names", "n_distinct_prices"]] = per_app[
    ["n_skus", "n_distinct_names", "n_distinct_prices"]].fillna(0).astype(int)

# distinct price points per app and period (deduplicated)
pts = (iu[iu.price > 0].drop_duplicates(["app_id", "inferred_period", "price"])
       [["app_id", "segment", "inferred_period", "price"]])
for p in PERIODS:
    sub = pts[pts.inferred_period == p]
    g = sub.groupby("app_id").price
    per_app["n_%s_prices" % p] = per_app.app_id.map(g.nunique()).fillna(0).astype(int)
    per_app["%s_max" % p] = per_app.app_id.map(g.max())
    per_app["%s_min" % p] = per_app.app_id.map(g.min())
per_app["lifetime_to_annual_multiple"] = (per_app.lifetime_max / per_app.annual_max).round(2)
per_app["annual_discount_vs_12x_monthly_pct"] = (
    100 * (1 - per_app.annual_max / (12 * per_app.monthly_max))).round(1)
per_app["n_periods_offered"] = sum((per_app["n_%s_prices" % p] > 0).astype(int) for p in PERIODS)
legacy_rx = r"(?i)legacy|discount|offer|sale|promo|special|win[\s\-]?back|exit|intro|% off|limited|deal|black friday|save \d"
per_app["n_promo_or_legacy_named_skus"] = per_app.app_id.map(
    iu[iu.iap_name.str.contains(legacy_rx, na=False)].groupby("app_id").size()).fillna(0).astype(int)
per_app["price_testing_signal"] = (
    (per_app[["n_weekly_prices", "n_monthly_prices", "n_quarterly_prices", "n_annual_prices",
              "n_lifetime_prices"]].max(axis=1) >= 2)).astype(int)
save(seg_sorted(per_app).sort_values(["segment", "rating_count"], ascending=[True, False]),
     "summary_iap_per_app.csv")

# SKU statistics are computed over apps that show an In-App Purchases list
with_list = per_app[per_app.n_skus > 0]
sku_seg = with_list.groupby("segment").agg(
    apps_with_iap_list=("app_id", "count"),
    median_skus=("n_skus", "median"),
    share_at_10_cap_pct=("n_skus", lambda s: pct((s >= 10).mean())),
    median_distinct_prices=("n_distinct_prices", "median"),
    share_2plus_prices_same_period_pct=("price_testing_signal", lambda s: pct(s.mean())),
    share_promo_legacy_named_pct=("n_promo_or_legacy_named_skus", lambda s: pct((s > 0).mean())),
).reset_index()
sku_seg.insert(1, "apps", sku_seg.segment.map(per_app.groupby("segment").size()))
sku_seg = seg_sorted(sku_seg)
tot = pd.DataFrame([{
    "segment": "ALL", "apps": len(per_app), "apps_with_iap_list": len(with_list),
    "median_skus": with_list.n_skus.median(), "share_at_10_cap_pct": pct((with_list.n_skus >= 10).mean()),
    "median_distinct_prices": with_list.n_distinct_prices.median(),
    "share_2plus_prices_same_period_pct": pct(with_list.price_testing_signal.mean()),
    "share_promo_legacy_named_pct": pct((with_list.n_promo_or_legacy_named_skus > 0).mean())}])
sku_seg = pd.concat([sku_seg, tot], ignore_index=True)
save(sku_seg, "summary_iap_sku_count_by_segment.csv")
out("\nSKUs per app by segment (US), apps WITH an IAP list:\n" + md_table(sku_seg, floatfmt="%.1f"))

# price points by segment and period (deduplicated app x price)
rows = []
for seg in SEG_ORDER + ["ALL", "CORE3"]:
    for p in PERIODS:
        sub = pts[pts.inferred_period == p]
        if seg == "CORE3":
            sub = sub[sub.segment.isin(SEG_ORDER[:3])]
        elif seg != "ALL":
            sub = sub[sub.segment == seg]
        if sub.empty:
            continue
        head = sub.groupby("app_id").price.max()
        rows.append({
            "segment": seg, "period": p, "apps": sub.app_id.nunique(),
            "price_points": len(sub), "min": sub.price.min(),
            "p25": sub.price.quantile(.25), "median": sub.price.median(),
            "p75": sub.price.quantile(.75), "max": sub.price.max(),
            "median_of_app_max": head.median(),
            "most_common_points_(n_apps)": mode_list(sub.price.round(2).tolist(), 4)})
pp = pd.DataFrame(rows)
save(pp, "summary_iap_price_points_by_segment.csv")
out("\nPrice points by segment and period, US$ (deduplicated app x price; period known):\n" + md_table(pp))

# who offers which periods
rows = []
for seg in SEG_ORDER + ["ALL"]:
    sub = per_app if seg == "ALL" else per_app[per_app.segment == seg]
    sub = sub[sub.n_skus > 0]
    if sub.empty:
        continue
    r = {"segment": seg, "apps_with_iap_list": len(sub)}
    for p in PERIODS:
        r["%s_pct" % p] = pct((sub["n_%s_prices" % p] > 0).mean())
    r["no_period_identified_pct"] = pct((sub.n_periods_offered == 0).mean())
    rows.append(r)
offer = pd.DataFrame(rows)
save(offer, "summary_iap_periods_offered_by_segment.csv")
out("\nShare of apps (with an IAP list) showing at least one SKU of each period:\n" + md_table(offer, floatfmt="%.1f"))

# lifetime
life = per_app[per_app.n_lifetime_prices > 0][
    ["app_id", "title", "segment", "tier", "rating_count", "lifetime_min", "lifetime_max",
     "annual_max", "monthly_max", "lifetime_to_annual_multiple"]].sort_values("rating_count", ascending=False)
save(life, "summary_iap_lifetime.csv")
out("\nApps listing a lifetime product (US): %d\n" % len(life) + md_table(life))
lm = life.lifetime_to_annual_multiple.dropna()
out("\nLifetime / annual multiple (apps with both): n=%d median=%.2f p25=%.2f p75=%.2f min=%.2f max=%.2f" % (
    len(lm), lm.median(), lm.quantile(.25), lm.quantile(.75), lm.min(), lm.max()))
life_seg = per_app[per_app.n_skus > 0].groupby("segment").agg(
    apps=("app_id", "count"), lifetime_apps=("n_lifetime_prices", lambda s: int((s > 0).sum()))).reset_index()
out("\n" + md_table(seg_sorted(life_seg)))

# annual discount
ad = per_app.dropna(subset=["annual_max", "monthly_max"])
ad_seg = ad.groupby("segment").agg(
    apps=("app_id", "count"), median_monthly=("monthly_max", "median"), median_annual=("annual_max", "median"),
    median_annual_discount_pct=("annual_discount_vs_12x_monthly_pct", "median"),
    median_annual_as_months=("annual_max", lambda s: 0)).reset_index()
ad["annual_as_months"] = ad.annual_max / ad.monthly_max
ad_seg["median_annual_as_months"] = ad_seg.segment.map(ad.groupby("segment").annual_as_months.median()).round(1)
ad_seg = seg_sorted(ad_seg)
ad_all = pd.DataFrame([{"segment": "ALL", "apps": len(ad), "median_monthly": ad.monthly_max.median(),
                        "median_annual": ad.annual_max.median(),
                        "median_annual_discount_pct": ad.annual_discount_vs_12x_monthly_pct.median(),
                        "median_annual_as_months": round(ad.annual_as_months.median(), 1)}])
ad_seg = pd.concat([ad_seg, ad_all], ignore_index=True)
save(ad_seg, "summary_iap_monthly_vs_annual_by_segment.csv")
out("\nApps with both a monthly and an annual SKU (highest listed price of each):\n" + md_table(ad_seg))

# most SKUs / price testing
pt = per_app.sort_values(["n_annual_prices", "n_monthly_prices"], ascending=False).head(25)[
    ["title", "segment", "n_skus", "n_distinct_prices", "n_weekly_prices", "n_monthly_prices",
     "n_quarterly_prices", "n_annual_prices", "n_lifetime_prices", "monthly_min", "monthly_max",
     "annual_min", "annual_max"]]
out("\nApps with the most distinct annual / monthly prices in the list (price-testing signal):\n" + md_table(pt))

# promoted IAPs
pu = prom[prom.country == "us"]
out("\nPromoted in-app purchases (US pages): %d products in %d apps; with Apple offer text: %d; free-trial text: %d" % (
    len(pu), pu.app_id.nunique(), int((pu.apple_offer_text.fillna("") != "").sum()), int(pu.has_free_trial_text.sum())))
if len(pu):
    out(md_table(pu[["app_title", "segment", "iap_name", "price_text", "apple_offer_text"]].fillna("")))
    trial = pu.apple_offer_text.fillna("").str.extract(r"(?i)free for ([\w ]+?),")[0].dropna()
    out("\nTrial lengths in Apple offer text: " + str(dict(Counter(trial))))

# AU / GB vs US
out("\n### AU and GB versus US\n")
loc_rows = []
head = (iap[(iap.price > 0) & iap.inferred_period.isin(PERIODS)]
        .groupby(["app_id", "country", "inferred_period"]).price.agg(["max", "min", "nunique"]).reset_index())
piv = head.pivot_table(index=["app_id", "inferred_period"], columns="country", values="max").reset_index()
for c in ("us", "au", "gb"):
    if c not in piv:
        piv[c] = np.nan
piv = piv.merge(us[["app_id", "title", "segment"]], on="app_id", how="left")
piv["au_over_us"] = (piv.au / piv.us).round(3)
piv["gb_over_us"] = (piv.gb / piv.us).round(3)
piv["au_in_usd_over_us"] = (piv.au / FX_AUD_PER_USD / piv.us).round(3)
piv["gb_in_usd_over_us"] = (piv.gb / FX_GBP_PER_USD / piv.us).round(3)
pv = piv.dropna(subset=["us"]).dropna(subset=["au", "gb"], how="all")
save(pv[["app_id", "title", "segment", "inferred_period", "us", "au", "gb", "au_over_us", "gb_over_us",
         "au_in_usd_over_us", "gb_in_usd_over_us"]].sort_values(["segment", "title", "inferred_period"]),
     "summary_iap_au_gb_vs_us_pairs.csv")
rows = []
for p in ["weekly", "monthly", "quarterly", "annual", "lifetime", "ALL"]:
    sub = pv if p == "ALL" else pv[pv.inferred_period == p]
    for c, fx in (("au", FX_AUD_PER_USD), ("gb", FX_GBP_PER_USD)):
        s = sub.dropna(subset=[c])
        if s.empty:
            continue
        ratio = s[c] / s.us
        rows.append({"period": p, "country": c.upper(), "pairs": len(s), "apps": s.app_id.nunique(),
                     "median_local_over_us_numeral": ratio.median(), "p25": ratio.quantile(.25),
                     "p75": ratio.quantile(.75), "fx_local_per_usd": fx,
                     "median_ratio_in_usd_terms": (ratio / fx).median(),
                     "share_same_numeral_pct": pct((ratio.round(3) == 1).mean()),
                     "share_below_fx_parity_pct": pct(((ratio / fx) < 0.97).mean())})
locs = pd.DataFrame(rows)
save(locs, "summary_iap_au_gb_vs_us.csv")
out("FX used (ECB reference rates 10 Dec 2026): AUD per USD %.4f, GBP per USD %.4f" % (FX_AUD_PER_USD, FX_GBP_PER_USD))
out(md_table(locs, floatfmt="%.3f"))
# robustness check 1: lowest listed price per app and period
pmin = head.pivot_table(index=["app_id", "inferred_period"], columns="country", values="min").reset_index()
for c in ("us", "au", "gb"):
    if c not in pmin:
        pmin[c] = np.nan
out("Check with the LOWEST listed price per app and period: median AU/US %.3f (n=%d), GB/US %.3f (n=%d)" % (
    (pmin.au / pmin.us).median(), int((pmin.au / pmin.us).notna().sum()),
    (pmin.gb / pmin.us).median(), int((pmin.gb / pmin.us).notna().sum())))
# robustness check 2: SKUs matched by a name that is unique in both lists (period not needed)
uniq_rows = []
for aid, g in iap[iap.price > 0].groupby("app_id"):
    lists = {c: gg for c, gg in g.groupby("country")}
    if "us" not in lists:
        continue
    us_names = lists["us"].iap_name.value_counts()
    for c in ("au", "gb"):
        if c not in lists:
            continue
        loc_names = lists[c].iap_name.value_counts()
        for nm in us_names.index:
            if us_names[nm] == 1 and loc_names.get(nm, 0) == 1:
                up = lists["us"][lists["us"].iap_name == nm].iloc[0]
                lp = lists[c][lists[c].iap_name == nm].iloc[0]
                uniq_rows.append({"app_id": aid, "app_title": up.app_title, "segment": up.segment,
                                  "iap_name": nm, "inferred_period": up.inferred_period, "country": c.upper(),
                                  "us_price": up.price, "local_price": lp.price,
                                  "local_over_us": round(lp.price / up.price, 3)})
uq = pd.DataFrame(uniq_rows)
if len(uq):
    save(uq, "summary_iap_au_gb_vs_us_unique_name_pairs.csv")
    for c in ("AU", "GB"):
        x = uq[uq.country == c]
        fx = FX_AUD_PER_USD if c == "AU" else FX_GBP_PER_USD
        out("Unique-name SKU pairs %s: n=%d (%d apps), median local/US numeral %.3f (p25 %.3f, p75 %.3f); "
            "same numeral %.1f%%; ratio below FX parity (x<0.97 of %.3f) %.1f%%; above 1.03x parity %.1f%%" % (
                c, len(x), x.app_id.nunique(), x.local_over_us.median(), x.local_over_us.quantile(.25),
                x.local_over_us.quantile(.75), pct((x.local_over_us.round(3) == 1).mean()), fx,
                pct((x.local_over_us / fx < 0.97).mean()), pct((x.local_over_us / fx > 1.03).mean())))
        byseg = x.groupby("segment").local_over_us.agg(["count", "median"]).reset_index()
        out(md_table(byseg, floatfmt="%.3f"))
# most common numeral pairs monthly & annual
for p in ("monthly", "annual"):
    s = pv[pv.inferred_period == p]
    for c in ("au", "gb"):
        pairs = Counter((a, b) for a, b in zip(s.us, s[c]) if not np.isnan(b))
        out("Most common US->%s %s pairs: %s" % (c.upper(), p, "; ".join(
            "%.2f->%.2f (%d)" % (a, b, n) for (a, b), n in pairs.most_common(8))))
# apps cheapest / dearest abroad
pv2 = pv[pv.inferred_period.isin(["monthly", "annual"])].copy()
out("\nLowest AU/US numeral ratios:\n" + md_table(pv2.dropna(subset=["au"]).sort_values("au_over_us").head(10)[
    ["title", "inferred_period", "us", "au", "au_over_us"]], floatfmt="%.2f"))
out("\nHighest AU/US numeral ratios:\n" + md_table(pv2.dropna(subset=["au"]).sort_values("au_over_us").tail(8)[
    ["title", "inferred_period", "us", "au", "au_over_us"]], floatfmt="%.2f"))
out("\nLowest GB/US numeral ratios:\n" + md_table(pv2.dropna(subset=["gb"]).sort_values("gb_over_us").head(10)[
    ["title", "inferred_period", "us", "gb", "gb_over_us"]], floatfmt="%.2f"))
out("\nHighest GB/US numeral ratios:\n" + md_table(pv2.dropna(subset=["gb"]).sort_values("gb_over_us").tail(8)[
    ["title", "inferred_period", "us", "gb", "gb_over_us"]], floatfmt="%.2f"))

# --------------------------------------------------------------------------
# 2. Release cadence
# --------------------------------------------------------------------------
out("\n## 2. Release cadence\n")
ver["dt"] = pd.to_datetime(ver.release_datetime_utc, errors="coerce", utc=True).dt.tz_localize(None)
ver = ver.dropna(subset=["dt"]).sort_values(["app_id", "dt"])
rows = []
for aid, g in ver.groupby("app_id"):
    g = g.sort_values("dt")
    n_exp = len(g)
    newest, oldest = g.dt.max(), g.dt.min()
    last12 = g[g.dt >= YEAR_AGO]
    n12 = len(last12)
    censored = int(n_exp >= 25 and oldest >= YEAR_AGO)
    gaps = g.dt.diff().dt.total_seconds().div(86400).dropna()
    gaps12 = gaps[g.dt.iloc[1:].values >= np.datetime64(YEAR_AGO)] if n_exp > 1 else gaps
    span = (newest - oldest).days
    if censored and span > 0:
        annualised = (n_exp - 1) / span * 365.0
    else:
        annualised = float(n12)
    g26 = g[g.dt >= pd.Timestamp("2026-01-01")]
    rows.append({
        "app_id": aid, "n_versions_exposed": n_exp,
        "oldest_exposed": oldest.date().isoformat(), "newest": newest.date().isoformat(),
        "releases_last_365d": n12, "history_truncated_within_12m": censored,
        "annualised_releases": round(annualised, 1),
        "median_gap_days_last_12m": round(gaps12.median(), 1) if len(gaps12) else np.nan,
        "days_since_last_release": (AS_OF - newest.normalize()).days,
        "releases_2026": len(g26),
        "share_generic_notes_2026_pct": pct(g26.note_is_generic.mean()) if len(g26) else np.nan,
        "median_note_chars_2026": g26.note_chars.median() if len(g26) else np.nan,
    })
cad = pd.DataFrame(rows).merge(us[["app_id", "title", "segment", "tier", "rating_count"]], on="app_id", how="right")
cad["has_history"] = cad.n_versions_exposed.notna().astype(int)
save(seg_sorted(cad).sort_values(["segment", "annualised_releases"], ascending=[True, False]),
     "summary_release_cadence_per_app.csv")
c2 = cad[cad.has_history == 1]
out("Apps with version history on the US page: %d of %d; versions exposed per app: max %d; apps with 25 exposed: %d; "
    "apps whose 25 exposed versions all fall inside the last 12 months (count truncated): %d" % (
        len(c2), len(cad), int(c2.n_versions_exposed.max()), int((c2.n_versions_exposed >= 25).sum()),
        int(c2.history_truncated_within_12m.sum())))


def cad_row(name, sub):
    return {
        "segment": name, "apps": len(sub),
        "median_releases_last_365d_(capped_25)": sub.releases_last_365d.median(),
        "median_annualised_releases": sub.annualised_releases.median(),
        "p75_annualised": sub.annualised_releases.quantile(.75),
        "median_of_app_median_gap_days": sub.median_gap_days_last_12m.median(),
        "share_24plus_per_year_pct": pct((sub.annualised_releases >= 24).mean()),
        "share_12plus_per_year_pct": pct((sub.annualised_releases >= 12).mean()),
        "share_no_release_6m_pct": pct((sub.days_since_last_release > 183).mean()),
        "share_no_release_12m_pct": pct((sub.days_since_last_release > 365).mean()),
        "share_truncated_pct": pct(sub.history_truncated_within_12m.mean()),
    }


rows = [cad_row(s, c2[c2.segment == s]) for s in SEG_ORDER if (c2.segment == s).any()]
rows.append(cad_row("CORE3 tier 1", c2[c2.segment.isin(SEG_ORDER[:3]) & (c2.tier == 1)]))
rows.append(cad_row("CORE3 tier 2", c2[c2.segment.isin(SEG_ORDER[:3]) & (c2.tier == 2)]))
rows.append(cad_row("ALL", c2))
cseg = pd.DataFrame(rows)
save(cseg, "summary_release_cadence_by_segment.csv")
out("\n" + md_table(cseg, floatfmt="%.1f"))
fast = c2.sort_values("annualised_releases", ascending=False).head(25)[
    ["title", "segment", "tier", "releases_last_365d", "history_truncated_within_12m", "annualised_releases",
     "median_gap_days_last_12m", "oldest_exposed", "share_generic_notes_2026_pct"]]
out("\nFastest shippers:\n" + md_table(fast, floatfmt="%.1f"))
stale = c2[c2.days_since_last_release > 183].sort_values("days_since_last_release", ascending=False)[
    ["title", "segment", "tier", "rating_count", "newest", "days_since_last_release"]]
save(stale, "summary_release_stale_apps.csv")
out("\nNo release in the last 6 months: %d apps (of which >12 months: %d)\n" % (
    len(stale), int((stale.days_since_last_release > 365).sum())) + md_table(stale, floatfmt="%.0f"))

# weekday
wd = ver[ver.dt >= YEAR_AGO].weekday.value_counts()
out("\nRelease weekday (UTC), last 12 months: " + ", ".join("%s %d" % (k, v) for k, v in wd.items()))

# themes in 2026 release notes
v26_all = ver[(ver.dt >= pd.Timestamp("2026-01-01"))].copy()
theme_cols = [c for c in ver.columns if c.startswith("theme_")]
# a note repeated verbatim by the same app (boilerplate) is counted once:
# normalise by dropping digits / version numbers and collapsing whitespace
v26_all["note_key"] = (v26_all.release_notes.fillna("").str.lower()
                       .str.replace(r"[\d.{}]+", "", regex=True).str.replace(r"\s+", " ", regex=True).str.strip())
v26 = v26_all.drop_duplicates(["app_id", "note_key"]).copy()
out("\n2026 releases in the exposed history: %d from %d apps; generic 'bug fixes' notes: %.1f%% of releases; "
    "median note length %d chars; distinct note texts (per app): %d (%.1f%% of releases repeat an earlier note of the same app)" % (
        len(v26_all), v26_all.app_id.nunique(), 100 * v26_all.note_is_generic.mean(), v26_all.note_chars.median(),
        len(v26), 100 * (1 - len(v26) / max(len(v26_all), 1))))
out("Theme shares below are computed over DISTINCT note texts per app (boilerplate repeated in every release counts once).")
rows = []
for seg in SEG_ORDER + ["CORE3", "ALL"]:
    if seg == "ALL":
        sub = v26
    elif seg == "CORE3":
        sub = v26[v26.segment.isin(SEG_ORDER[:3])]
    else:
        sub = v26[v26.segment == seg]
    if sub.empty:
        continue
    sub_all = v26_all if seg == "ALL" else (
        v26_all[v26_all.segment.isin(SEG_ORDER[:3])] if seg == "CORE3" else v26_all[v26_all.segment == seg])
    r = {"segment": seg, "releases_2026": len(sub_all), "distinct_notes_2026": len(sub),
         "apps": sub.app_id.nunique(),
         "generic_note_pct": pct(sub_all.note_is_generic.mean())}
    for t in theme_cols:
        r[t.replace("theme_", "") + "_rel_pct"] = pct(sub[t].mean())
        r[t.replace("theme_", "") + "_apps_pct"] = pct(sub.groupby("app_id")[t].max().mean())
    rows.append(r)
th = pd.DataFrame(rows)
save(th, "summary_release_note_themes_2026.csv")
brief = ["ai", "apple_watch", "widgets", "live_activities", "healthkit", "social", "programs", "bug_fixes"]
t_rel = th[["segment", "releases_2026", "distinct_notes_2026", "apps", "generic_note_pct"] + [b + "_rel_pct" for b in brief]]
t_app = th[["segment", "apps"] + [b + "_apps_pct" for b in brief]]
out("\nShare of distinct 2026 release notes mentioning the theme (%):\n" + md_table(t_rel, floatfmt="%.1f"))
out("\nShare of apps with at least one 2026 release note mentioning the theme (%):\n" + md_table(t_app, floatfmt="%.1f"))
extra = [c.replace("theme_", "") for c in theme_cols if c.replace("theme_", "") not in brief]
t_x = th[["segment", "apps"] + [b + "_apps_pct" for b in extra]]
out("\nExtra themes, share of apps with at least one 2026 mention (%):\n" + md_table(t_x, floatfmt="%.1f"))
# counts of mentions overall
cnt = {t.replace("theme_", ""): (int(v26[t].sum()), int(v26.groupby("app_id")[t].max().sum())) for t in theme_cols}
out("\nTheme counts 2026 (releases, apps): " + json.dumps(cnt))
# theme leaders
for t in ("theme_ai", "theme_apple_watch", "theme_widgets", "theme_live_activities", "theme_healthkit", "theme_social"):
    top = v26.groupby(["app_id", "app_title"])[t].sum().sort_values(ascending=False).head(8)
    out("Top apps for %s (2026 releases mentioning): %s" % (
        t, "; ".join("%s (%d)" % (k[1][:28], v) for k, v in top.items() if v > 0)))

# --------------------------------------------------------------------------
# 3. Privacy labels
# --------------------------------------------------------------------------
out("\n## 3. Privacy labels\n")
CATS = ["HEALTH_AND_FITNESS", "IDENTIFIERS", "USAGE_DATA", "PURCHASES", "CONTACT_INFO", "LOCATION",
        "USER_CONTENT", "DIAGNOSTICS", "SENSITIVE_INFO", "FINANCIAL_INFO", "CONTACTS", "SEARCH_HISTORY",
        "BROWSING_HISTORY", "OTHER"]
pa = us[["app_id", "title", "segment", "tier", "rating_count", "privacy_track", "privacy_linked",
         "privacy_not_linked", "privacy_not_collected", "privacy_no_details",
         "privacy_track_n_categories", "privacy_linked_n_categories", "privacy_not_linked_n_categories"]].copy()
for c in CATS:
    for tname, tid in (("any", None), ("track", "DATA_USED_TO_TRACK_YOU"), ("linked", "DATA_LINKED_TO_YOU"),
                       ("not_linked", "DATA_NOT_LINKED_TO_YOU")):
        sub = prv[prv.data_category == c]
        if tid:
            sub = sub[sub.privacy_type == tid]
        pa["%s_%s" % (c.lower(), tname)] = pa.app_id.isin(set(sub.app_id)).astype(int)
purposes = ["THIRD_PARTY_ADVERTISING", "DEVELOPERS_ADVERTISING", "ANALYTICS", "PRODUCT_PERSONALIZATION",
            "APP_FUNCTIONALITY", "OTHER_PURPOSES"]
for p in purposes:
    pa["purpose_" + p.lower()] = pa.app_id.isin(set(prvd[prvd.purpose == p].app_id)).astype(int)
pa["n_categories_collected"] = pa.app_id.map(
    prv[prv.data_category.notna() & (prv.data_category != "")].groupby("app_id").data_category.nunique()).fillna(0).astype(int)
save(pa, "summary_privacy_per_app.csv")


def priv_row(name, sub):
    r = {"segment": name, "apps": len(sub),
         "track_pct": pct(sub.privacy_track.mean()), "linked_pct": pct(sub.privacy_linked.mean()),
         "not_linked_pct": pct(sub.privacy_not_linked.mean()),
         "not_collected_pct": pct(sub.privacy_not_collected.mean()),
         "no_details_pct": pct(sub.privacy_no_details.mean()),
         "median_categories_collected": sub.n_categories_collected.median()}
    for c in ["HEALTH_AND_FITNESS", "IDENTIFIERS", "USAGE_DATA", "PURCHASES", "CONTACT_INFO", "LOCATION",
              "USER_CONTENT", "DIAGNOSTICS", "SENSITIVE_INFO"]:
        r[c.lower() + "_any_pct"] = pct(sub[c.lower() + "_any"].mean())
    for c in ["HEALTH_AND_FITNESS", "IDENTIFIERS", "USAGE_DATA", "PURCHASES", "CONTACT_INFO", "LOCATION"]:
        r[c.lower() + "_linked_pct"] = pct(sub[c.lower() + "_linked"].mean())
    for c in ["IDENTIFIERS", "USAGE_DATA", "PURCHASES", "CONTACT_INFO", "LOCATION", "HEALTH_AND_FITNESS"]:
        r[c.lower() + "_track_pct"] = pct(sub[c.lower() + "_track"].mean())
    for p in purposes:
        r["purpose_" + p.lower() + "_pct"] = pct(sub["purpose_" + p.lower()].mean())
    return r


rows = [priv_row(s, pa[pa.segment == s]) for s in SEG_ORDER if (pa.segment == s).any()]
rows.append(priv_row("CORE3 tier 1", pa[pa.segment.isin(SEG_ORDER[:3]) & (pa.tier == 1)]))
rows.append(priv_row("CORE3 tier 2", pa[pa.segment.isin(SEG_ORDER[:3]) & (pa.tier == 2)]))
rows.append(priv_row("ALL", pa))
ps = pd.DataFrame(rows)
save(ps, "summary_privacy_by_segment.csv")
out(md_table(ps[["segment", "apps", "track_pct", "linked_pct", "not_linked_pct", "not_collected_pct",
                 "no_details_pct", "median_categories_collected"]], floatfmt="%.1f"))
out("\nCategories collected for any purpose (% of apps):\n" + md_table(
    ps[["segment"] + [c for c in ps.columns if c.endswith("_any_pct")]], floatfmt="%.1f"))
out("\nCategories linked to the user (% of apps):\n" + md_table(
    ps[["segment"] + [c for c in ps.columns if c.endswith("_linked_pct") and c != "linked_pct"]], floatfmt="%.1f"))
out("\nCategories used to track (% of apps):\n" + md_table(
    ps[["segment"] + [c for c in ps.columns if c.endswith("_track_pct") and c != "track_pct"]], floatfmt="%.1f"))
out("\nPurposes declared (% of apps):\n" + md_table(
    ps[["segment"] + [c for c in ps.columns if c.startswith("purpose_")]], floatfmt="%.1f"))
nc = pa[pa.privacy_not_collected == 1][["title", "segment", "tier", "rating_count"]].sort_values("rating_count", ascending=False)
out("\nApps declaring 'Data Not Collected': %d\n" % len(nc) + md_table(nc, floatfmt="%.0f"))
big = pa[pa.segment.isin(SEG_ORDER[:3])].sort_values("rating_count", ascending=False).head(25)[
    ["title", "segment", "privacy_track", "privacy_linked", "privacy_not_linked", "n_categories_collected",
     "health_and_fitness_linked", "identifiers_track", "usage_data_track", "purpose_third_party_advertising"]]
out("\nTop 25 core apps by ratings — privacy flags:\n" + md_table(big, floatfmt="%.0f"))
dt_counts = prvd[prvd.data_type.notna() & (prvd.data_type != "")].drop_duplicates(["app_id", "data_type"]).data_type.value_counts().head(25)
out("\nMost declared data types (apps): " + "; ".join("%s %d" % (k, v) for k, v in dt_counts.items()))

# --------------------------------------------------------------------------
# 4. Listing text
# --------------------------------------------------------------------------
out("\n## 4. Listing text\n")
us["title"] = us.title.fillna("")
us["subtitle"] = us.subtitle.fillna("")


def title_sep(t):
    if ":" in t:
        return "colon"
    if re.search(r"\s[-–—]\s", t):
        return "dash"
    if "|" in t:
        return "pipe"
    if "・" in t or "·" in t or "•" in t:
        return "dot"
    return "none"


us["title_separator"] = us.title.map(title_sep)
us["title_words"] = us.title.map(lambda t: len(re.findall(r"[A-Za-z0-9+#']+", t)))
us["subtitle_words"] = us.subtitle.map(lambda t: len(re.findall(r"[A-Za-z0-9+#']+", t)))
AI_RX = re.compile(r"(?<![A-Za-z])AI(?![A-Za-z])")
us["ai_in_title"] = us.title.map(lambda t: int(bool(AI_RX.search(t))))
us["ai_in_subtitle"] = us.subtitle.map(lambda t: int(bool(AI_RX.search(t))))
us["ai_in_title_or_subtitle"] = ((us.ai_in_title + us.ai_in_subtitle) > 0).astype(int)

STRONG_VERBS = {"build", "get", "lose", "burn", "gain", "transform", "reach", "achieve", "find", "join",
                "become", "stay", "unlock", "crush", "sculpt", "improve", "discover", "start", "make",
                "create", "download", "turn", "learn", "feel", "book", "elevate", "maximize", "optimize",
                "level", "take", "meet", "see", "grow", "be"}
WEAK_VERBS = {"track", "plan", "log", "train", "lift", "move", "sweat", "tone", "shape", "record", "share",
              "work", "connect", "push", "manage", "monitor", "measure", "count", "master", "follow"}
SUPERLATIVE_RX = re.compile(r"#\s?1\b|\bbest\b|\bsmartest\b|\bultimate\b|\beasiest\b|\bfastest\b|"
                            r"\bsimplest\b|\bworld'?s\b|\bno\.? ?1\b", re.I)


def subtitle_formula(sx):
    """Rule-based grouping of subtitles into six formulas (first match wins)."""
    s = sx.strip()
    if not s:
        return "0 no subtitle"
    low = s.lower().replace("’", "'")
    words = re.findall(r"[a-z0-9+#']+", low)
    first = words[0] if words else ""
    padded = " " + low + " "
    has_you = " your " in padded or " you " in padded or " my " in padded
    if first in STRONG_VERBS or (first in WEAK_VERBS and (has_you or "." in s or "," in s
                                                         or re.search(r"&\s*(?:%s)\b" % "|".join(
                                                             STRONG_VERBS | WEAK_VERBS), low))):
        return "E imperative benefit"
    if (has_you or s.endswith("!") or s.endswith(".") or SUPERLATIVE_RX.search(s)
            or first in ("the", "a", "an")):
        return "F tagline or claim"
    if "," in s or "•" in s or "·" in s or "|" in s:
        return "C keyword list (commas)"
    if "&" in s or " and " in padded or "+" in s:
        return "B paired keywords (A & B)"
    if re.search(r"\b(?:for|by|with|at|in|to|from)\b", low):
        return "D keyword phrase with preposition"
    return "A keyword stack, no connector"


us["subtitle_formula"] = us.subtitle.map(subtitle_formula)


def text_row(name, sub):
    return {
        "segment": name, "apps": len(sub),
        "median_title_chars": sub.title_chars.median(), "title_ge28_pct": pct((sub.title_chars >= 28).mean()),
        "title_le15_pct": pct((sub.title_chars <= 15).mean()),
        "median_subtitle_chars": sub[sub.subtitle_chars > 0].subtitle_chars.median(),
        "subtitle_ge28_pct": pct((sub.subtitle_chars >= 28).mean()),
        "no_subtitle_pct": pct((sub.subtitle_chars == 0).mean()),
        "title_colon_pct": pct((sub.title_separator == "colon").mean()),
        "title_dash_pct": pct((sub.title_separator == "dash").mean()),
        "title_no_separator_pct": pct((sub.title_separator == "none").mean()),
        "ai_in_title_pct": pct(sub.ai_in_title.mean()),
        "ai_in_subtitle_pct": pct(sub.ai_in_subtitle.mean()),
        "ai_in_either_pct": pct(sub.ai_in_title_or_subtitle.mean()),
    }


rows = [text_row(s, us[us.segment == s]) for s in SEG_ORDER if (us.segment == s).any()]
rows.append(text_row("ALL", us))
ts = pd.DataFrame(rows)
save(ts, "summary_title_subtitle_by_segment.csv")
out(md_table(ts, floatfmt="%.1f"))

STOP = {"the", "a", "an", "and", "for", "to", "of", "in", "with", "your", "by", "at", "on", "you", "my",
        "is", "it", "or", "from", "s", "1", "app"}


def toks(t):
    t = t.lower().replace("’", "'")
    return [w for w in re.findall(r"[a-z0-9+#]+(?:'[a-z]+)?", t) if w not in STOP]


def brand_tokens(row):
    """Words of the brand part of the title (before ':' / ' - ' / '|')."""
    part = re.split(r"\s*[:|–—]\s*|\s+-\s+", row.title)[0]
    if part == row.title:
        return set()
    return set(toks(part))


rows = []
for field in ("title", "subtitle"):
    for seg in SEG_ORDER + ["CORE3", "ALL"]:
        if seg == "ALL":
            sub = us
        elif seg == "CORE3":
            sub = us[us.segment.isin(SEG_ORDER[:3])]
        else:
            sub = us[us.segment == seg]
        c = Counter()
        for _, r in sub.iterrows():
            ws = set(toks(getattr(r, field)))
            if field == "title":
                ws = ws - brand_tokens(r) if len(ws - brand_tokens(r)) else ws
            c.update(ws)
        for w, n in c.most_common(40):
            rows.append({"field": field, "segment": seg, "word": w, "apps": n,
                         "share_pct": pct(n / max(len(sub), 1))})
words = pd.DataFrame(rows)
save(words, "summary_title_subtitle_words.csv")
for field in ("title", "subtitle"):
    for seg in SEG_ORDER[:4] + ["ALL"]:
        w = words[(words.field == field) & (words.segment == seg)].head(18)
        out("Top %s words — %s: %s" % (field, seg, ", ".join("%s %d" % (a, b) for a, b in zip(w.word, w.apps))))
# bigrams in subtitles
bg = Counter()
for s in us.subtitle:
    w = [x for x in re.findall(r"[a-z0-9+#&]+", s.lower())]
    bg.update(set(zip(w, w[1:])))
out("Top subtitle bigrams: " + ", ".join("%s %s (%d)" % (a, b, n) for (a, b), n in bg.most_common(30)))
sf = us.groupby(["segment", "subtitle_formula"]).size().unstack(fill_value=0)
sf = sf.reindex([s for s in SEG_ORDER if s in sf.index])
sf.loc["ALL"] = sf.sum()
sft = sf.T
sft["ALL_pct"] = (100 * sft["ALL"] / sft["ALL"].sum()).round(1)
save(sft.reset_index(), "summary_subtitle_formulas.csv")
out("\nSubtitle formulas (apps):\n" + md_table(sft, index=True, floatfmt="%.1f"))
for f in sorted(us.subtitle_formula.unique()):
    ex = us[us.subtitle_formula == f].sort_values("rating_count", ascending=False).head(6)
    out("Examples %s: %s" % (f, " | ".join("%s — %s" % (a[:26], b) for a, b in zip(ex.title, ex.subtitle))))
save(us[["app_id", "title", "subtitle", "segment", "tier", "title_chars", "subtitle_chars", "title_separator",
         "subtitle_formula", "ai_in_title", "ai_in_subtitle", "rating_count"]], "summary_title_subtitle_per_app.csv")


# media
def media_row(name, sub):
    return {
        "segment": name, "apps": len(sub),
        "median_phone_screenshots": sub.n_screenshots_phone.median(),
        "phone_10_screenshots_pct": pct((sub.n_screenshots_phone >= 10).mean()),
        "phone_le5_screenshots_pct": pct((sub.n_screenshots_phone <= 5).mean()),
        "phone_video_pct": pct((sub.n_videos_phone > 0).mean()),
        "landscape_phone_media_pct": pct((sub.phone_media_orientation == "landscape").mean()),
        "ipad_screenshots_pct": pct((sub.n_screenshots_pad > 0).mean()),
        "watch_screenshots_pct": pct((sub.n_screenshots_watch > 0).mean()),
        "median_watch_screenshots_if_any": sub[sub.n_screenshots_watch > 0].n_screenshots_watch.median(),
        "tv_screenshots_pct": pct((sub.n_screenshots_tv > 0).mean()),
        "mac_screenshots_pct": pct((sub.n_screenshots_mac > 0).mean()),
        "in_app_event_live_pct": pct((sub.n_app_events > 0).mean()),
        "promoted_iap_pct": pct((sub.n_promoted_iap > 0).mean()),
        "accessibility_declared_pct": pct((sub.n_accessibility_features > 0).mean()),
        "featured_in_story_pct": pct((sub.n_featured_in_stories > 0).mean()),
        "editors_choice_pct": pct((sub.editors_choice > 0).mean()),
    }


rows = [media_row(s, us[us.segment == s]) for s in SEG_ORDER if (us.segment == s).any()]
rows.append(media_row("CORE3 tier 1", us[us.segment.isin(SEG_ORDER[:3]) & (us.tier == 1)]))
rows.append(media_row("ALL", us))
ms = pd.DataFrame(rows)
save(ms, "summary_media_by_segment.csv")
out("\nMedia and merchandising by segment:\n" + md_table(ms, floatfmt="%.1f"))
out("Phone screenshot count distribution: " + str(dict(us.n_screenshots_phone.value_counts().sort_index())))
out("Phone video count distribution: " + str(dict(us.n_videos_phone.value_counts().sort_index())))
vid = us[us.n_videos_phone > 0].sort_values("rating_count", ascending=False)[["title", "segment", "n_videos_phone"]]
out("Apps with a phone preview video (%d): %s" % (len(vid), "; ".join(vid.title.str[:30].tolist()[:40])))
ev = us[us.n_app_events > 0][["title", "segment"]]
out("Apps with a live in-app event card (%d): %s" % (len(ev), "; ".join(ev.title.str[:30].tolist())))
ec = us[us.editors_choice > 0][["title", "segment"]]
out("Editors' Choice badge (%d): %s" % (len(ec), "; ".join(ec.title.str[:30].tolist())))
acc = Counter()
for s in us.accessibility_features.dropna():
    acc.update([x.strip() for x in s.split(";") if x.strip()])
out("Accessibility features declared (apps): " + str(dict(acc.most_common())))


# description
def desc_row(name, sub):
    return {
        "segment": name, "apps": len(sub),
        "median_chars": sub.desc_chars.median(), "p25_chars": sub.desc_chars.quantile(.25),
        "p75_chars": sub.desc_chars.quantile(.75), "ge3500_chars_pct": pct((sub.desc_chars >= 3500).mean()),
        "median_words": sub.desc_words.median(),
        "median_first_paragraph_chars": sub.desc_first_paragraph_chars.median(),
        "median_bullet_lines": sub.desc_bullet_lines.median(),
        "uses_bullets_pct": pct((sub.desc_bullet_lines >= 3).mean()),
        "caps_headings_pct": pct((sub.desc_caps_heading_lines >= 2).mean()),
        "emoji_pct": pct((sub.desc_emoji_count > 0).mean()),
        "subscription_terms_pct": pct(sub.desc_has_subscription_terms.mean()),
        "price_in_text_pct": pct(sub.desc_mentions_price.mean()),
        "free_trial_pct": pct(sub.desc_mentions_free_trial.mean()),
        "apple_watch_pct": pct(sub.desc_mentions_apple_watch.mean()),
        "apple_health_pct": pct(sub.desc_mentions_health.mean()),
        "ai_pct": pct(sub.desc_mentions_ai.mean()),
        "award_or_press_pct": pct(sub.desc_mentions_award_or_press.mean()),
        "user_count_claim_pct": pct(sub.desc_mentions_user_count.mean()),
        "no_ads_claim_pct": pct(sub.desc_mentions_no_ads.mean()),
    }


rows = [desc_row(s, us[us.segment == s]) for s in SEG_ORDER if (us.segment == s).any()]
rows.append(desc_row("ALL", us))
ds = pd.DataFrame(rows)
save(ds, "summary_description_by_segment.csv")
out("\nDescription length and structure:\n" + md_table(ds, floatfmt="%.1f"))

# --------------------------------------------------------------------------
# 5. Product facts
# --------------------------------------------------------------------------
out("\n## 5. Product facts\n")


def major(v):
    try:
        return float(str(v).split(".")[0])
    except Exception:
        return np.nan


us["min_ios_major"] = us.min_os_iphone.map(major)
us["plat_pad"] = us.app_platforms.fillna("").str.contains("pad").astype(int)
us["plat_watch"] = us.app_platforms.fillna("").str.contains("watch").astype(int)
us["plat_tv"] = us.app_platforms.fillna("").str.contains("tv").astype(int)
us["plat_mac"] = us.app_platforms.fillna("").str.contains("mac").astype(int)
us["plat_messages"] = us.app_platforms.fillna("").str.contains("messages").astype(int)
us["english_only"] = (us.language_count == 1).astype(int)


def fact_row(name, sub):
    return {
        "segment": name, "apps": len(sub),
        "median_size_mb": sub.size_mb.median(), "p25_size_mb": sub.size_mb.quantile(.25),
        "p75_size_mb": sub.size_mb.quantile(.75),
        "median_languages": sub.language_count.median(), "one_language_pct": pct(sub.english_only.mean()),
        "ge10_languages_pct": pct((sub.language_count >= 10).mean()),
        "age_4plus_pct": pct((sub.age_rating == "4+").mean()),
        "age_9plus_pct": pct((sub.age_rating == "9+").mean()),
        "age_13plus_pct": pct(sub.age_rating.isin(["12+", "13+"]).mean()),
        "age_16plus_or_more_pct": pct(sub.age_rating.isin(["16+", "17+", "18+"]).mean()),
        "median_min_ios": sub.min_ios_major.median(),
        "min_ios_ge17_pct": pct((sub.min_ios_major >= 17).mean()),
        "min_ios_ge18_pct": pct((sub.min_ios_major >= 18).mean()),
        "min_ios_le15_pct": pct((sub.min_ios_major <= 15).mean()),
        "native_ipad_pct": pct(sub.plat_pad.mean()),
        "apple_watch_app_pct": pct(sub.plat_watch.mean()),
        "apple_tv_app_pct": pct(sub.plat_tv.mean()),
        "native_mac_app_pct": pct(sub.plat_mac.mean()),
        "imessage_pct": pct(sub.plat_messages.mean()),
        "compat_lists_vision_pct": pct(sub.supports_vision.mean()),
        "compat_lists_mac_pct": pct(sub.supports_mac.mean()),
        "category_health_fitness_pct": pct((sub.category == "Health & Fitness").mean()),
        "chart_badge_pct": pct(sub.chart_position.notna().mean()),
        "median_chart_position": sub.chart_position.median(),
        "free_download_pct": pct((sub.is_free == 1).mean()),
        "family_sharing_pct": pct(sub.capabilities.fillna("").str.contains("Family Sharing").mean()),
    }


rows = [fact_row(s, us[us.segment == s]) for s in SEG_ORDER if (us.segment == s).any()]
rows.append(fact_row("CORE3 tier 1", us[us.segment.isin(SEG_ORDER[:3]) & (us.tier == 1)]))
rows.append(fact_row("ALL", us))
fs = pd.DataFrame(rows)
save(fs, "summary_product_facts_by_segment.csv")
out(md_table(fs, floatfmt="%.1f"))
out("\nCategory shown (US): " + str(dict(us.category.value_counts())))
out("Age rating (US): " + str(dict(us.age_rating.value_counts())))
out("Minimum iOS major (US): " + str(dict(us.min_ios_major.value_counts().sort_index())))
out("appPlatforms combos: " + str(dict(us.app_platforms.value_counts())))
out("Designed-for note: " + str(dict(us.designed_for_note.fillna("(none)").value_counts())))
out("Paid downloads: " + "; ".join("%s (%s)" % (a, b) for a, b in zip(
    us[us.is_free == 0].title, us[us.is_free == 0].offer_button)))
out("Chart badge names: " + str(dict(us.chart_name.value_counts())))
chart = us[us.chart_position.notna()].sort_values("chart_position")[["title", "segment", "chart_position", "chart_name"]]
out("\nApps with a chart badge on the US page (%d):\n" % len(chart) + md_table(chart.head(60), floatfmt="%.0f"))
out("Capabilities: " + str(dict(Counter(x.strip() for s in us.capabilities.dropna() for x in s.split(";") if x.strip()))))
out("Location note present: %d apps" % int(us.location_note.notna().sum()))
big_small = us.sort_values("size_mb")[["title", "segment", "size_mb"]]
out("Smallest apps: " + "; ".join("%s %.0f MB" % (a[:25], b) for a, b in zip(big_small.title.head(8), big_small.size_mb.head(8))))
out("Largest apps: " + "; ".join("%s %.0f MB" % (a[:25], b) for a, b in zip(big_small.title.tail(8), big_small.size_mb.tail(8))))
lang_top = us.sort_values("language_count", ascending=False)[["title", "language_count"]].head(12)
out("Most languages: " + "; ".join("%s %d" % (a[:25], b) for a, b in zip(lang_top.title, lang_top.language_count)))
langc = Counter()
for s in us.languages.dropna():
    langc.update([x.strip() for x in s.split(";") if x.strip()])
out("Most supported languages (apps): " + ", ".join("%s %d" % (k, v) for k, v in langc.most_common(15)))

# --------------------------------------------------------------------------
# 6. Ratings
# --------------------------------------------------------------------------
out("\n## 6. Ratings\n")
rt = us.dropna(subset=["rating_count"]).copy()
rt = rt[rt.rating_count > 0]
# the page shows the average rounded to one decimal; the histogram gives it to 3 decimals
rt["rating_avg_shown"] = rt.rating_avg
rt["rating_avg"] = rt.rating_avg_from_histogram.fillna(rt.rating_avg)
rt["log10_count"] = np.log10(rt.rating_count)
rt["one_to_five_ratio"] = rt.stars_1 / rt.stars_5


def rating_row(name, sub):
    s100 = sub[sub.rating_count >= 100]
    return {
        "segment": name, "apps_with_ratings": len(sub), "apps_ge100_ratings": len(s100),
        "median_rating_count": sub.rating_count.median(),
        "median_avg_rating": sub.rating_avg.median(),
        "avg_ge_4_7_pct": pct((sub.rating_avg >= 4.7).mean()),
        "avg_lt_4_3_pct": pct((sub.rating_avg < 4.3).mean()),
        "median_share_5_star_pct": pct(s100.share_5_star.median()) if len(s100) else np.nan,
        "median_share_1_star_pct": pct(s100.share_1_star.median()) if len(s100) else np.nan,
        "pooled_share_5_star_pct": pct(sub.stars_5.sum() / sub.rating_count.sum()),
        "pooled_share_1_star_pct": pct(sub.stars_1.sum() / sub.rating_count.sum()),
        "spearman_count_vs_avg": round(sub[["rating_count", "rating_avg"]].corr(method="spearman").iloc[0, 1], 2)
        if len(sub) >= 5 else np.nan,
    }


rows = [rating_row(s, rt[rt.segment == s]) for s in SEG_ORDER if (rt.segment == s).any()]
rows.append(rating_row("ALL", rt))
rs = pd.DataFrame(rows)
save(rs, "summary_ratings_by_segment.csv")
out(md_table(rs, floatfmt="%.2f"))
bins = [0, 100, 1000, 10000, 100000, 10 ** 9]
labels = ["<100", "100-999", "1k-9.9k", "10k-99k", "100k+"]
rt["count_bucket"] = pd.cut(rt.rating_count, bins=bins, labels=labels, right=False)
rb = rt.groupby("count_bucket", observed=True).agg(
    apps=("app_id", "count"), median_avg=("rating_avg", "median"), p25_avg=("rating_avg", lambda s: s.quantile(.25)),
    min_avg=("rating_avg", "min"), median_1_star_pct=("share_1_star", lambda s: pct(s.median())),
    median_5_star_pct=("share_5_star", lambda s: pct(s.median()))).reset_index()
save(rb, "summary_ratings_by_count_bucket.csv")
out("\nAverage rating by rating-count bucket (US, all segments):\n" + md_table(rb))
rb3 = rt[rt.segment.isin(SEG_ORDER[:3])].groupby(["segment", "count_bucket"], observed=True).agg(
    apps=("app_id", "count"), median_avg=("rating_avg", "median"),
    median_1_star_pct=("share_1_star", lambda s: pct(s.median()))).reset_index()
save(rb3, "summary_ratings_by_count_bucket_core_segments.csv")
out("\nCore segments by bucket:\n" + md_table(rb3))
pol = rt[rt.rating_count >= 1000].sort_values("share_1_star", ascending=False).head(15)[
    ["title", "segment", "rating_count", "rating_avg", "share_5_star", "share_1_star"]]
out("\nHighest 1-star share (>=1,000 ratings):\n" + md_table(pol, floatfmt="%.3f"))
best = rt[rt.rating_count >= 1000].sort_values("share_1_star").head(15)[
    ["title", "segment", "rating_count", "rating_avg", "share_5_star", "share_1_star"]]
out("\nLowest 1-star share (>=1,000 ratings):\n" + md_table(best, floatfmt="%.3f"))
top = rt[rt.segment.isin(SEG_ORDER[:3])].sort_values("rating_count", ascending=False).head(25)[
    ["title", "segment", "rating_count", "rating_avg", "share_5_star", "share_4_star", "share_3_star",
     "share_2_star", "share_1_star"]]
out("\nHistograms of the 25 largest core apps:\n" + md_table(top, floatfmt="%.3f"))
out("Apps with zero ratings on US page: %d; with <100: %d" % (
    int((us.rating_count.fillna(0) == 0).sum()), int((us.rating_count.fillna(0) < 100).sum())))
# country comparison
cc = ok.pivot_table(index="app_id", columns="country", values=["rating_count", "rating_avg", "chart_position"])
cc.columns = ["%s_%s" % (a, b) for a, b in cc.columns]
cc = cc.reset_index().merge(us[["app_id", "title", "segment"]], on="app_id")
for col in ("rating_count_au", "rating_count_gb", "rating_avg_au", "rating_avg_gb",
            "chart_position_us", "chart_position_au", "chart_position_gb"):
    if col not in cc:
        cc[col] = np.nan
if cc.rating_count_au.notna().any() or cc.rating_count_gb.notna().any():
    c3 = cc.dropna(subset=["rating_count_au", "rating_count_gb"], how="all").copy()
    c3["au_share_of_us_ratings"] = (c3.rating_count_au / c3.rating_count_us).round(3)
    c3["gb_share_of_us_ratings"] = (c3.rating_count_gb / c3.rating_count_us).round(3)
    save(c3.sort_values("rating_count_us", ascending=False), "summary_country_comparison.csv")
    out("\nAU / GB vs US (80-app subset): median AU ratings = %.1f%% of US, GB = %.1f%% of US; "
        "median avg rating US %.2f, AU %.2f, GB %.2f; chart badge US %d, AU %d, GB %d apps" % (
            100 * c3.au_share_of_us_ratings.median(), 100 * c3.gb_share_of_us_ratings.median(),
            c3.rating_avg_us.median(), c3.rating_avg_au.median(), c3.rating_avg_gb.median(),
            int(c3.get("chart_position_us", pd.Series(dtype=float)).notna().sum()),
            int(c3.get("chart_position_au", pd.Series(dtype=float)).notna().sum()),
            int(c3.get("chart_position_gb", pd.Series(dtype=float)).notna().sum())))
    hi = c3[c3.rating_count_us >= 1000].sort_values("gb_share_of_us_ratings", ascending=False).head(10)
    out("Highest GB/US rating-count ratio: " + "; ".join("%s %.2f" % (a[:25], b) for a, b in zip(hi.title, hi.gb_share_of_us_ratings)))
    hi = c3[c3.rating_count_us >= 1000].sort_values("au_share_of_us_ratings", ascending=False).head(10)
    out("Highest AU/US rating-count ratio: " + "; ".join("%s %.2f" % (a[:25], b) for a, b in zip(hi.title, hi.au_share_of_us_ratings)))

# --------------------------------------------------------------------------
# 7. Developer portfolios
# --------------------------------------------------------------------------
out("\n## 7. Developer portfolios\n")
dv = us.groupby(["developer_id", "developer"]).agg(
    apps_in_set=("app_id", "count"), segments=("segment", lambda s: "; ".join(sorted(set(s)))),
    total_us_ratings=("rating_count", "sum"), titles=("title", lambda s: " | ".join(s)),
    sellers=("seller", lambda s: "; ".join(sorted(set(str(x) for x in s)))),
    max_more_by_developer_shown=("n_more_by_developer_shown", "max")).reset_index()
dv = dv.sort_values(["apps_in_set", "total_us_ratings"], ascending=False)
save(dv, "summary_developer_portfolios.csv")
multi = dv[dv.apps_in_set >= 2]
out("Developer accounts in the set: %d; with 2+ apps: %d (covering %d apps)" % (
    len(dv), len(multi), int(multi.apps_in_set.sum())))
out(md_table(multi[["developer", "apps_in_set", "segments", "total_us_ratings", "titles", "max_more_by_developer_shown"]], floatfmt="%.0f"))
out("\n'More by this developer' shelf: shown on %d of %d pages; median apps shown when present %.0f; max %d" % (
    int((us.n_more_by_developer_shown > 0).sum()), len(us),
    us[us.n_more_by_developer_shown > 0].n_more_by_developer_shown.median(), int(us.n_more_by_developer_shown.max())))
mb = us.sort_values("n_more_by_developer_shown", ascending=False).head(20)[["developer", "title", "segment", "n_more_by_developer_shown"]]
out(md_table(mb, floatfmt="%.0f"))
ms_seg = us.groupby("segment").agg(apps=("app_id", "count"),
                                  with_other_apps_pct=("n_more_by_developer_shown", lambda s: pct((s > 0).mean())),
                                  with_5plus_other_apps_pct=("n_more_by_developer_shown", lambda s: pct((s >= 5).mean()))).reset_index()
out("\n" + md_table(seg_sorted(ms_seg), floatfmt="%.1f"))

# --------------------------------------------------------------------------
# 8. Extras: "You Might Also Like" graph, in-app events, tier split of prices
# --------------------------------------------------------------------------
out("\n## 8. Extras\n")
sim = pd.read_csv(os.path.join(OUT_DIR, "ios_similar_apps.csv"), dtype={"app_id": str, "similar_app_id": str})
su = sim[sim.country == "us"]
in_set = set(us.app_id)
seg_of = dict(zip(us.app_id, us.segment))
top_sim = (su.groupby(["similar_app_id", "similar_title"]).agg(
    shown_on_pages=("app_id", "nunique"),
    shown_on_core3_pages=("segment", lambda x: int(x.isin(SEG_ORDER[:3]).sum()))).reset_index()
    .sort_values("shown_on_pages", ascending=False))
top_sim["in_app_set"] = top_sim.similar_app_id.isin(in_set).astype(int)
top_sim["segment_if_in_set"] = top_sim.similar_app_id.map(seg_of).fillna("")
save(top_sim, "summary_similar_apps_most_shown.csv")
out("'You Might Also Like' shelf: %d edges on %d US pages (max %d per page); %.1f%% of edges point to an app in the set" % (
    len(su), su.app_id.nunique(), int(su.groupby("app_id").size().max()),
    100 * su.similar_app_id.isin(in_set).mean()))
out(md_table(top_sim.head(25), floatfmt="%.0f"))
for seg in SEG_ORDER[:3]:
    ss = su[su.segment == seg]
    t = ss.groupby("similar_title").app_id.nunique().sort_values(ascending=False).head(12)
    out("Most shown on %s pages: %s" % (seg, "; ".join("%s (%d)" % (k[:30], v) for k, v in t.items())))
    same = ss.similar_app_id.map(seg_of)
    out("  edges from %s pages by target segment: %s" % (seg, dict(same.fillna("outside set").value_counts())))

evs = pd.read_csv(os.path.join(OUT_DIR, "ios_app_events.csv"), dtype={"app_id": str})
eu = evs[evs.country == "us"] if len(evs) else evs
if len(eu):
    out("\nIn-app events live on US pages (%d events, %d apps); kinds: %s" % (
        len(eu), eu.app_id.nunique(), dict(eu.event_kind.value_counts())))
    out(md_table(eu[["app_title", "segment", "event_kind", "event_title", "start", "end"]].fillna("")))

tier = per_app[per_app.segment.isin(SEG_ORDER[:3])].groupby(["segment", "tier"]).agg(
    apps=("app_id", "count"), with_iap_list=("n_skus", lambda x: int((x > 0).sum())),
    median_monthly_max=("monthly_max", "median"), median_annual_max=("annual_max", "median"),
    lifetime_apps=("n_lifetime_prices", lambda x: int((x > 0).sum())),
    weekly_apps=("n_weekly_prices", lambda x: int((x > 0).sum())),
    median_skus=("n_skus", "median")).reset_index()
save(tier, "summary_iap_core_segments_by_tier.csv")
out("\nCore segments by tier (highest listed monthly / annual price per app):\n" + md_table(tier))
paid = us[us.is_free == 0][["title", "segment", "tier", "offer_button", "rating_count", "has_iap_flag"]]
save(paid, "summary_paid_download_apps.csv")
out("\nPaid-download apps (%d):\n" % len(paid) + md_table(paid, floatfmt="%.0f"))

# --------------------------------------------------------------------------
# 9. File index of ../ios_listing (row counts use a CSV reader: notes are multi-line)
# --------------------------------------------------------------------------
FILE_DESCRIPTIONS = {
    'ios_app_events.csv':
        'In-app event cards live on the page (title, kind, start, end)',
    'ios_iap_prices.csv':
        'One row per in-app purchase shown on a page: app, country, rank, IAP name, price, currency, inferred billing period and the basis of the inference',
    'ios_listing_app_set.csv':
        'The 242 apps (selection rule, segment, tier, AU/GB flag) taken from ios/ios_universe.csv on 11 Dec 2026',
    'ios_listing_teardown.csv':
        'One row per app and country (US 242, AU 80, GB 82): every fact parsed from the listing page - title, subtitle, seller, price, rating histogram, age rating, chart badge, size, languages, compatibility, media counts, description metrics, current version, privacy summary, events, shelves; rows with fetch_status=not_found are 404 pages',
    'ios_listing_text_corpus.jsonl.gz':
        'Title, subtitle and full description per app and country (e-mail addresses and @handles redacted)',
    'ios_privacy_labels.csv':
        'App, privacy type, data category, purposes and data types (one row per app x type x category)',
    'ios_privacy_labels_detail.csv':
        'App, privacy type, purpose, data category, data type (most detailed level)',
    'ios_promoted_iap.csv':
        "Promoted in-app purchases (Subscriptions / In-App Purchases shelves) with product identifier, price and Apple's own offer line (period and free-trial length)",
    'ios_similar_apps.csv':
        "'You Might Also Like' apps shown on each page (rank, app id, title, subtitle)",
    'ios_version_history.csv':
        'Version history exposed on the page (at most 25 versions per app): version, release date and time (UTC), release-note text, generic-note flag, theme flags',
    'summary_country_comparison.csv':
        'US / AU / GB rating count, average and chart badge for the 80-app subset',
    'summary_coverage.csv':
        'Pages with data by segment and country',
    'summary_description_by_segment.csv':
        'Description length and structure by segment',
    'summary_developer_portfolios.csv':
        "Developer accounts, apps in the set, 'More by this developer' shelf size",
    'summary_iap_au_gb_vs_us.csv':
        'AU and GB price numerals relative to US by period (highest listed price per app and period), with ECB exchange rates',
    'summary_iap_au_gb_vs_us_pairs.csv':
        'The app x period price pairs behind the previous table',
    'summary_iap_au_gb_vs_us_unique_name_pairs.csv':
        'SKU pairs matched by a product name that is unique in both storefront lists',
    'summary_iap_core_segments_by_tier.csv':
        'Core segments split by tier: headline prices, lifetime and weekly counts',
    'summary_iap_lifetime.csv':
        'Apps listing a lifetime product and the multiple of the annual price',
    'summary_iap_monthly_vs_annual_by_segment.csv':
        'Annual price versus 12 x monthly by segment',
    'summary_iap_per_app.csv':
        'Per app (US): SKUs listed, distinct prices, lowest / highest price per period, lifetime-to-annual multiple, annual discount, price-testing flag',
    'summary_iap_periods_offered_by_segment.csv':
        'Share of apps showing a weekly / monthly / quarterly / semiannual / annual / lifetime product',
    'summary_iap_price_points_by_segment.csv':
        'Price-point distribution by segment and period (US$, deduplicated app x price)',
    'summary_iap_sku_count_by_segment.csv':
        'SKUs per app, share at the 10-item cap, share with several prices for one period',
    'summary_media_by_segment.csv':
        'Screenshots, preview videos, events, promoted IAPs, accessibility labels, featuring by segment',
    'summary_paid_download_apps.csv':
        'Apps with an upfront price',
    'summary_privacy_by_segment.csv':
        'Privacy types, categories and purposes by segment',
    'summary_privacy_per_app.csv':
        'Per app privacy flags: types, categories by type, purposes',
    'summary_product_facts_by_segment.csv':
        'Size, languages, age rating, minimum iOS, device support, category, chart badge by segment',
    'summary_ratings_by_count_bucket.csv':
        'Average rating and 1-star share by rating-count bucket',
    'summary_ratings_by_count_bucket_core_segments.csv':
        'Same, for the three core segments',
    'summary_ratings_by_segment.csv':
        'Rating count, average, histogram shares and count-average correlation by segment',
    'summary_release_cadence_by_segment.csv':
        'Release cadence by segment and tier',
    'summary_release_cadence_per_app.csv':
        'Per app: versions exposed, releases in the last 365 days, truncation flag, annualised rate, median gap, days since last release, share of generic notes',
    'summary_release_note_themes_2026.csv':
        'Share of distinct 2026 release notes and of apps mentioning each theme, by segment',
    'summary_release_stale_apps.csv':
        'Apps with no release in the last 6 months',
    'summary_similar_apps_most_shown.csv':
        "Apps most often shown in 'You Might Also Like' across the set",
    'summary_subtitle_formulas.csv':
        'Subtitle formula counts by segment',
    'summary_title_subtitle_by_segment.csv':
        'Title / subtitle length and pattern statistics by segment',
    'summary_title_subtitle_per_app.csv':
        'Title, subtitle, lengths, separator, subtitle formula, AI flag per app',
    'summary_title_subtitle_words.csv':
        'Most frequent title and subtitle words by segment (apps using the word)',
}

csv.field_size_limit(10 ** 9)
index_rows = []
for fname in sorted(os.listdir(OUT_DIR)):
    if fname == "ios_listing_file_index.csv":
        continue
    fpath = os.path.join(OUT_DIR, fname)
    if fname.endswith(".csv"):
        with open(fpath, encoding="utf-8", newline="") as fh:
            n_rows = sum(1 for _ in csv.reader(fh)) - 1
    elif fname.endswith(".gz"):
        with gzip.open(fpath, "rt", encoding="utf-8") as fh:
            n_rows = sum(1 for _ in fh)
    else:
        n_rows = ""
    index_rows.append({"file": fname, "rows": n_rows, "kb": round(os.path.getsize(fpath) / 1024.0, 1),
                       "description": FILE_DESCRIPTIONS.get(fname, "")})
with open(os.path.join(OUT_DIR, "ios_listing_file_index.csv"), "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=["file", "rows", "kb", "description"])
    w.writeheader()
    w.writerows(index_rows)

os.makedirs(os.path.dirname(DIGEST), exist_ok=True)
with open(DIGEST, "w", encoding="utf-8") as f:
    f.write("\n".join(digest) + "\n")
print("digest:", DIGEST, "(%d lines)" % len(digest))
