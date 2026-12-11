#!/usr/bin/env python3
"""Charts for the cross-store registry (step 4).  Needs matplotlib (not in the base image: pip install matplotlib).

Reads the tables written by xs_02 / xs_03 and the two universes; writes 12 PNG files (200 dpi) to
<repo>/reports/figures/.  Every chart carries a title, axis labels, the data-as-of date and a source line.

Design rules followed (dataviz skill): form first, colour last; thin bars with a rounded data end and a square
baseline; hairline solid grid; text in ink colours only; one fixed colour per segment in every chart
(tracker blue, AI planner orange, programs / coaching aqua, mass-market yellow, niche pink, other grey);
ordered buckets use a one-hue blue ramp; legends for two or more series; selective direct labels.
Palettes were checked with the skill's validate_palette.js (categorical adjacent and all-pairs, ordinal ramps).
The table twin of each chart is the CSV named in reports/figures/captions.md.
"""
import os
import re

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from matplotlib.patches import PathPatch  # noqa: E402
from matplotlib.path import Path  # noqa: E402

from xs_common import FIG_DIR, GP, GYM_SEGMENTS, IOS, MM, OUT, PRICING, compact  # noqa: E402

DPI = 200
INK, INK2, GRID, AXIS, SURFACE = "#191919", "#666666", "#e7e7e7", "#c2c2c2", "#ffffff"
C_ST, C_AI, C_PC, C_MM, C_ND, C_OTHER = "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#b4b4b4"
SEG_COLOR = {"strength_tracker": C_ST, "ai_planner": C_AI, "programs_coaching": C_PC, MM: C_MM, "niche_discipline": C_ND}
SEG_NAME = {"strength_tracker": "Strength tracker", "ai_planner": "AI planner", "programs_coaching": "Programs / coaching",
            MM: "Mass-market home workout", "niche_discipline": "Niche discipline / tool"}
ORD5 = ["#0e3d7e", "#1757ac", "#257de0", "#519ced", "#84b9f3"]   # dark -> light
ORD4 = ["#0e3d7e", "#2370cd", "#519ced", "#84b9f3"]
ASOF = "Data as of 11 Dec 2026"
plt.rcParams.update({
    "font.family": ["Inter", "Liberation Sans", "DejaVu Sans"], "font.size": 8.5, "text.color": INK, "axes.labelcolor": INK2,
    "axes.edgecolor": AXIS, "axes.linewidth": 0.6, "xtick.color": INK2, "ytick.color": INK2, "xtick.labelsize": 8, "ytick.labelsize": 8.5,
    "axes.spines.top": False, "axes.spines.right": False, "figure.facecolor": SURFACE, "axes.facecolor": SURFACE,
    "savefig.facecolor": SURFACE, "figure.dpi": DPI, "savefig.dpi": DPI, "axes.axisbelow": True})
CAPTIONS = []


def read(path):
    return pd.read_csv(path, dtype=str, keep_default_na=False)


def n(s):
    return pd.to_numeric(s, errors="coerce")


# ------------------------------------------------------------------------------------------------ helpers
def new_fig(w, h, title, subtitle):
    fig = plt.figure(figsize=(w, h))
    fig.text(0.02, 1 - 0.20 / h, title, fontsize=12.5, fontweight="semibold", color=INK, ha="left", va="top")
    fig.text(0.02, 1 - 0.47 / h, subtitle, fontsize=8.8, color=INK2, ha="left", va="top")
    return fig


def footer(fig, source, note=""):
    h = fig.get_figheight()
    txt = f"{ASOF}. Source: {source}"
    if note:
        txt += "\n" + note
    fig.text(0.02, 0.10 / h, txt, fontsize=7.2, color=INK2, ha="left", va="bottom", linespacing=1.35)


def add_axes(fig, left, bottom, width, height):
    """Axes placed in inches from the left / bottom edge (keeps transforms fixed for the rounded marks)."""
    W, H = fig.get_figwidth(), fig.get_figheight()
    return fig.add_axes([left / W, bottom / H, width / W, height / H])


def style_h(ax, xlabel, grid=True):
    ax.spines["left"].set_visible(False)
    ax.spines["bottom"].set_color(AXIS)
    ax.tick_params(axis="both", length=0, pad=4)
    if grid:
        ax.xaxis.grid(True, color=GRID, linewidth=0.6)
    ax.set_xlabel(xlabel, fontsize=8.3, labelpad=6)


def style_v(ax, ylabel):
    ax.spines["left"].set_visible(False)
    ax.spines["bottom"].set_color(AXIS)
    ax.tick_params(axis="both", length=0, pad=4)
    ax.yaxis.grid(True, color=GRID, linewidth=0.6)
    ax.set_ylabel(ylabel, fontsize=8.3, labelpad=6)


def px_per_data(ax):
    bb = ax.bbox
    xl, yl = ax.get_xlim(), ax.get_ylim()
    return bb.width / (xl[1] - xl[0]), bb.height / abs(yl[1] - yl[0])


def hbar(ax, y, x0, x1, h, color, rounded=True, r_css=4, z=3):
    """Horizontal bar from x0 to x1 centred on y; the data end is rounded (4 css px), the baseline end square."""
    if x1 <= x0:
        return
    sx, sy = px_per_data(ax)
    r = r_css * DPI / 96
    rx, ry = (min(r / sx, (x1 - x0)), min(r / sy, h / 2)) if rounded else (0, 0)
    lo, hi = y - h / 2, y + h / 2
    verts = [(x0, lo), (x1 - rx, lo), (x1, lo), (x1, lo + ry), (x1, hi - ry), (x1, hi), (x1 - rx, hi), (x0, hi), (x0, lo)]
    codes = [Path.MOVETO, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CLOSEPOLY]
    ax.add_patch(PathPatch(Path(verts, codes), facecolor=color, edgecolor="none", zorder=z))


def vbar(ax, x, y0, y1, w, color, rounded=True, r_css=4, z=3):
    if y1 <= y0:
        return
    sx, sy = px_per_data(ax)
    r = r_css * DPI / 96
    rx, ry = (min(r / sx, w / 2), min(r / sy, (y1 - y0))) if rounded else (0, 0)
    lo, hi = x - w / 2, x + w / 2
    verts = [(lo, y0), (lo, y1 - ry), (lo, y1), (lo + rx, y1), (hi - rx, y1), (hi, y1), (hi, y1 - ry), (hi, y0), (lo, y0)]
    codes = [Path.MOVETO, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CLOSEPOLY]
    ax.add_patch(PathPatch(Path(verts, codes), facecolor=color, edgecolor="none", zorder=z))


def legend_row(fig, x_in, y_in, items, marker="rect", gap=0.22, fontsize=8.2):
    """Legend in figure space: items = [(label, colour)], laid out left to right starting at (x_in, y_in) inches."""
    W, H = fig.get_figwidth(), fig.get_figheight()
    rend = fig.canvas.get_renderer()
    x = x_in
    for label, color in items:
        if marker == "rect":
            fig.patches.append(plt.Rectangle((x / W, (y_in - 0.045) / H), 0.11 / W, 0.09 / H, transform=fig.transFigure, facecolor=color, edgecolor="none"))
        else:
            fig.lines.append(plt.Line2D([(x + 0.055) / W], [y_in / H], marker="o", markersize=5.5, color=color, transform=fig.transFigure,
                                        markeredgecolor=SURFACE, markeredgewidth=0.6, linestyle="none"))
        t = fig.text((x + 0.16) / W, y_in / H, label, fontsize=fontsize, color=INK2, ha="left", va="center")
        x += 0.16 + t.get_window_extent(rend).width / DPI + gap


def save(fig, name, caption_title, shows, takeaway, table):
    os.makedirs(FIG_DIR, exist_ok=True)
    path = os.path.join(FIG_DIR, name)
    fig.savefig(path, dpi=DPI)
    plt.close(fig)
    CAPTIONS.append((name, caption_title, shows, takeaway, table))
    print("wrote", os.path.relpath(path, os.path.join(FIG_DIR, "..", "..")))


def tick_compact(ax, axis="x"):
    """One number style per axis: in full when the axis stays under 10,000, otherwise K / M for every tick."""
    hi = max(abs(v) for v in (ax.get_xlim() if axis == "x" else ax.get_ylim()))

    def f(v, _):
        if not v:
            return "0"
        if hi < 1e4:
            return f"{int(round(v)):,}"
        if hi < 1e6:
            return f"{v / 1e3:g}K"
        return f"{v / 1e6:g}M"
    (ax.xaxis if axis == "x" else ax.yaxis).set_major_formatter(matplotlib.ticker.FuncFormatter(f))


def seg_of(r):
    return r.segment


# ------------------------------------------------------------------------------------------------- charts
def ranked_bars(R, value_col, title, subtitle, xlabel, name, cap, source, only_note, label_suffix):
    d = R[(R.in_gym_strength_set == "1") & (R[value_col] != "")].copy()
    d["v"] = n(d[value_col])
    d = d.sort_values("v", ascending=False).head(25)
    rows = len(d)
    fig = new_fig(8.2, 0.9 + rows * 0.265 + 1.0, title, subtitle)
    ax = add_axes(fig, 2.55, 0.95, 4.95, rows * 0.265)
    vmax = d.v.max()
    ax.set_xlim(0, vmax * 1.13)
    ax.set_ylim(rows - 0.5, -0.5)
    style_h(ax, xlabel)
    tick_compact(ax)
    sx, _ = px_per_data(ax)
    labels = []
    for i, r in enumerate(d.itertuples()):
        hbar(ax, i, 0, r.v, 0.62, SEG_COLOR[r.segment])
        ax.text(r.v + 7 / sx * DPI / 96, i, compact(r.v), va="center", ha="left", fontsize=8, color=INK)
        tag = only_note.get(r.availability, "")
        labels.append(r.canonical_name + ("  ·  " + tag if tag else ""))
    ax.set_yticks(range(rows))
    ax.set_yticklabels(labels, color=INK)
    used = [s for s in GYM_SEGMENTS + [MM] if s in set(d.segment)]
    legend_row(fig, 0.16, fig.get_figheight() - 0.80, [(SEG_NAME[s] + (" (gym variant)" if s == MM else ""), SEG_COLOR[s]) for s in used])
    footer(fig, source, "Segments are the harvesters' classification (inference). " + label_suffix)
    save(fig, name, *cap)
    return d


def chart_01_02(R):
    d1 = ranked_bars(
        R, "ios_us_rating_count", "Top 25 gym / strength apps by US App Store rating count",
        "Lifetime, store-reported ratings in the US storefront; apps of the cross-store registry",
        "US App Store rating count", "01_top25_ios_us_rating_count.png",
        ("Top 25 gym / strength apps by iOS US rating count",
         "The 25 registry apps (trackers, AI planners, programs / coaching and gym variants of mass-market publishers) with the most US App Store ratings, coloured by segment.",
         "Five apps hold 233K-299K ratings each (BODi, Fitbod, Nike Training Club, FitOn, Ladder); the three largest trackers (Strong, Hevy, Liftoff) have about 108K each.",
         "cross_store/cross_store_registry.csv (ios_us_rating_count)"),
        "App Store lookup API (ios_apps_master.csv), cross_store_registry.csv.", {"ios_only": "iOS only"},
        "iOS counts are per country (US shown) and are not comparable with Google Play's worldwide counts.")
    d2 = ranked_bars(
        R, "gp_max_installs", "Top 25 gym / strength apps by Google Play installs",
        "Lifetime, worldwide install counter shown on the Play listing; apps of the cross-store registry",
        "Google Play installs (worldwide, lifetime)", "02_top25_google_play_installs.png",
        ("Top 25 gym / strength apps by Google Play installs",
         "The 25 registry apps with the largest lifetime worldwide install counter on Google Play, coloured by segment.",
         "Installs are led by Muscle Booster (53M), Freeletics (39M) and Nike Training Club (29M); the trackers Hevy, JEFIT, Gym WP and BG.Studio's tracker sit near 9-11M.",
         "cross_store/cross_store_registry.csv (gp_max_installs)"),
        "Google Play listings (gp_apps_master.csv, spot_check_listings_gp.csv), cross_store_registry.csv.", {"android_only": "Android only"},
        "Play installs are worldwide and lifetime; they are not comparable with iOS per-country rating counts.")
    return d1, d2


def chart_03(V):
    title = "Search visibility leaders on each store (US storefront)"
    fig = new_fig(10.8, 6.1, title, "Number of the 67 tracked keywords for which the app ranks in the top 10; top 15 apps per store")
    for k, (store, label) in enumerate((("app_store", "App Store (iTunes Search API order)"), ("google_play", "Google Play (web search order)"))):
        d = V[V.store == store].head(15).copy()
        d["v"] = n(d.keywords_top10_us_of_67)
        ax = add_axes(fig, 2.75 + k * 5.2, 1.05, 2.6, 3.75)
        ax.set_xlim(0, 54)
        ax.set_ylim(14.5, -0.5)
        style_h(ax, "Keywords in the US top 10 (of 67)")
        ax.set_xticks([0, 10, 20, 30, 40, 50])
        sx, _ = px_per_data(ax)
        for i, r in enumerate(d.itertuples()):
            seg = r.canonical_segment or r.store_segment
            hbar(ax, i, 0, r.v, 0.62, SEG_COLOR.get(seg, C_OTHER))
            ax.text(r.v + 6 / sx * DPI / 96, i, f"{int(r.v)}", va="center", ha="left", fontsize=8, color=INK)
        ax.set_yticks(range(len(d)))
        ax.set_yticklabels([a if len(a) <= 34 else a[:33] + "…" for a in d.app], color=INK)
        ax.set_title(label, fontsize=9, color=INK, loc="left", pad=8, fontweight="medium")
    legend_row(fig, 0.16, 6.1 - 0.80, [(SEG_NAME[s], SEG_COLOR[s]) for s in GYM_SEGMENTS + [MM]] + [("Other / outside the universe", C_OTHER)])
    footer(fig, "ios_keyword_rankings.csv, gp_keyword_rankings.csv, leaderboard_search_visibility.csv.",
           "The two stores are not like for like: the App Store API returns up to 200 results per keyword, Google Play web search at most 30. Colour = registry segment.")
    save(fig, "03_keyword_visibility_leaders.png", "Keyword-visibility leaders per store",
         "For each store, the 15 apps that rank in the US top 10 for the most of the 67 tracked keywords, coloured by segment.",
         "Fitbod (47), Strong (34) and Hevy (28) lead on iOS; Hevy and Leap's Home Workout (36 each) lead on Google Play, where Fitbod has 16 and Strong 18.",
         "cross_store/leaderboard_search_visibility.csv")


def store_country_rows(CC, chart, top):
    rows = []
    for store, ccs in (("app_store", ["us", "gb", "au", "ca", "de"]), ("google_play", ["us", "gb", "au", "ca", "de", "in", "br"])):
        for cc in ccs:
            x = CC[(CC.store == store) & (CC.country == cc) & (CC.chart == chart) & (CC.top_n == str(top))]
            if len(x):
                rows.append((store, cc, x.iloc[0]))
    return rows


def chart_04(CC):
    fig = new_fig(8.2, 5.9, "Gym / strength apps in the Health & Fitness top 50: free versus grossing",
                  "Apps classified as tracker, AI planner, programs / coaching or niche discipline among the first 50 chart positions")
    ax = add_axes(fig, 1.95, 0.95, 5.6, 3.75)
    free = store_country_rows(CC, "top_free", 50)
    gro = {(s, c): r for s, c, r in store_country_rows(CC, "top_grossing", 50)}
    ys, labels, y = [], [], 0
    last = None
    for s, c, r in free:
        if last and s != last:
            y += 0.8
        last = s
        f, g = int(r.gym_strength_4_segments), int(gro[(s, c)].gym_strength_4_segments)
        ax.plot([f, g], [y, y], color=AXIS, linewidth=1.6, zorder=2, solid_capstyle="round")
        ax.scatter([f], [y], s=46, color="#84b9f3", edgecolor=SURFACE, linewidth=1.5, zorder=4)
        ax.scatter([g], [y], s=46, color="#0f4a96", edgecolor=SURFACE, linewidth=1.5, zorder=5)
        ax.text(g + 0.33, y, f"{g}", va="center", ha="left", fontsize=8, color=INK)
        ys.append(y)
        labels.append(("App Store  " if s == "app_store" else "Google Play  ") + c.upper())
        y += 1
    ax.set_ylim(y - 0.4, -0.6)
    ax.set_xlim(0, 14.5)
    ax.set_xticks(range(0, 15, 2))
    ax.set_xticks(range(1, 15, 2), minor=True)
    style_h(ax, "Gym / strength apps among the top 50 (count; 2 apps = 4% of the list)")
    ax.xaxis.grid(True, which="minor", color=GRID, linewidth=0.6)
    ax.tick_params(axis="x", which="minor", length=0)
    ax.set_yticks(ys)
    ax.set_yticklabels(labels, color=INK)
    legend_row(fig, 0.16, 5.9 - 0.80, [("Top free", "#84b9f3"), ("Top grossing", "#0f4a96")], marker="dot")
    footer(fig, "ios_charts.csv, gp_charts.csv (Health & Fitness charts fetched 11 Dec 2026), stats_chart_composition.csv.",
           "Number = top-grossing count; read the top-free count from the axis (one gridline per app). Each app carries its own store's segment label (inference).")
    save(fig, "04_gym_share_top50_free_vs_grossing.png", "Gym / strength share of top free versus top grossing",
         "For every store and storefront, the number of trackers, AI planners, programs / coaching and niche-discipline apps (the four segments counted in notes 01 and 02; no mass-market apps) in the Health & Fitness top 50 free and top 50 grossing.",
         "Gym / strength apps hold more top-grossing than top-free places in all 12 store-country lists: 45 of 250 grossing against 27 of 250 free slots on iOS, 41 against 16 on Google Play (five shared storefronts); without niche disciplines 45 against 25 and 41 against 13.",
         "cross_store/stats_chart_composition.csv")


def chart_05(CC):
    segs = [("strength_tracker", C_ST), ("ai_planner", C_AI), ("programs_coaching", C_PC), ("home_workout_massmarket", C_MM), ("niche_discipline", C_ND)]
    fig = new_fig(10.4, 5.95, "Chart composition by segment, Health & Fitness top 50",
                  "Number of top-50 positions held by each training segment, per store and storefront")
    for k, (chart, label) in enumerate((("top_free", "Top free"), ("top_grossing", "Top grossing"))):
        ax = add_axes(fig, 1.95 + k * 4.25, 0.95, 3.75, 3.75)
        rows = store_country_rows(CC, chart, 50)
        ys, labels, y, last = [], [], 0, None
        ax.set_xlim(0, 17)
        for s, c, r in rows:
            if last and s != last:
                y += 0.8
            last = s
            ys.append(y)
            labels.append(("App Store  " if s == "app_store" else "Google Play  ") + c.upper())
            y += 1
        ax.set_ylim(y - 0.4, -0.6)
        style_h(ax, "Apps among the top 50")
        ax.set_xticks(range(0, 17, 4))
        for (s, c, r), yy in zip(rows, ys):
            x0 = 0
            vals = [(int(r[col]), color) for col, color in segs]
            nz = [i for i, (v, _) in enumerate(vals) if v > 0]
            for i, (v, color) in enumerate(vals):
                if v == 0:
                    continue
                hbar(ax, yy, x0, x0 + v, 0.62, color, rounded=(i == nz[-1]))
                ax.plot([x0, x0], [yy - 0.31, yy + 0.31], color=SURFACE, linewidth=1.3, zorder=4) if x0 > 0 else None
                x0 += v
            ax.text(x0 + 0.3, yy, f"{x0}", va="center", ha="left", fontsize=8, color=INK)
        ax.set_yticks(ys)
        ax.set_yticklabels(labels if k == 0 else [""] * len(ys), color=INK)
        ax.set_title(label, fontsize=9, color=INK, loc="left", pad=8, fontweight="medium")
    legend_row(fig, 0.16, 5.95 - 0.80, [("Strength tracker", C_ST), ("AI planner", C_AI), ("Programs / coaching", C_PC),
                                       ("Mass-market home workout", C_MM), ("Niche discipline / tool", C_ND)])
    footer(fig, "ios_charts.csv, gp_charts.csv, stats_chart_composition.csv.",
           "End labels give the five-segment total. The other top-50 places belong to nutrition, wearables, gym chains, other fitness, health and non-fitness apps.")
    save(fig, "05_chart_composition_by_segment_top50.png", "Chart composition by segment (top 50, each store and storefront)",
         "Stacked counts of trackers, AI planners, programs / coaching, mass-market home-workout and niche apps among the top 50 free and top 50 grossing Health & Fitness apps.",
         "Free charts carry trackers and (on Google Play) mass-market home-workout apps; grossing charts are led by programs / coaching on iOS and by a mix of trackers, AI planners and programs on Google Play.",
         "cross_store/stats_chart_composition.csv")


def chart_06(Y):
    fig = new_fig(10.4, 5.3, "Release-year cohorts of gym / strength apps still listed",
                  "Apps of the three gym segments by year of first release, stacked by segment; all tiers of each store universe")
    years = list(range(2013, 2027))
    for k, (store, label, ymax, step) in enumerate((("app_store", "App Store universe (apps found in charts or the top 200 search results)", None, None),
                                                    ("google_play", "Google Play universe (apps on charts or in the top 30 search results)", None, None))):
        ax = add_axes(fig, 0.75 + k * 5.1, 0.95, 4.45, 3.15)
        d = Y[(Y.store == store) & Y.segment.isin(GYM_SEGMENTS)].copy()
        d["year"], d["apps"] = n(d.year), n(d.apps)
        d["yb"] = d.year.where(d.year >= 2013, 2012)
        p = d.groupby(["yb", "segment"]).apps.sum().unstack(fill_value=0).reindex([2012] + years).fillna(0)
        tot = p.sum(axis=1)
        ax.set_xlim(2011.3, 2026.7)
        ax.set_ylim(0, tot.max() * 1.12)
        style_v(ax, "Apps first released in the year")
        tick_compact(ax, "y")
        for yv in [2012] + years:
            y0 = 0
            vals = [(p.loc[yv].get(s, 0), SEG_COLOR[s]) for s in GYM_SEGMENTS]
            nz = [i for i, (v, _) in enumerate(vals) if v > 0]
            for i, (v, color) in enumerate(vals):
                if v <= 0:
                    continue
                vbar(ax, yv, y0, y0 + v, 0.62, color, rounded=(i == nz[-1]))
                if y0 > 0:
                    ax.plot([yv - 0.31, yv + 0.31], [y0, y0], color=SURFACE, linewidth=1.0, zorder=4)
                y0 += v
            if yv >= 2024:
                ax.text(yv, y0 + tot.max() * 0.015, f"{int(y0):,}", ha="center", va="bottom", fontsize=7.8, color=INK)
        ax.set_xticks([2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026])
        ax.set_xticklabels(["≤2012", "2014", "2016", "2018", "2020", "2022", "2024", "2026"])
        ax.set_title(label, fontsize=8.6, color=INK, loc="left", pad=8, fontweight="medium")
    legend_row(fig, 0.16, 5.3 - 0.80, [(SEG_NAME[s], SEG_COLOR[s]) for s in GYM_SEGMENTS])
    footer(fig, "ios_universe.csv (release date from the lookup API), gp_universe.csv (\"Released on\" of the listing), stats_release_years.csv.",
           "Survivor view: delisted apps are missing, and 2026 covers January to 11 December. The two universes are built differently, so compare shapes, not heights.")
    save(fig, "06_release_year_cohorts.png", "Release-year cohorts",
         "Number of tracker, AI-planner and programs / coaching apps by first-release year in each store's universe (all tiers).",
         "Supply exploded in 2026 on both stores: 49.5% of the iOS gym-segment apps found and 37.4% of the Google Play ones were first released in 2026, yet that cohort holds 0.5% of iOS US ratings and 1.3% of Google Play ratings.",
         "cross_store/stats_release_years.csv, cross_store/stats_release_cohorts.csv")


def chart_07(U):
    buckets = [("le30d_pct", "30 days or less"), ("d31_90_pct", "31-90 days"), ("d91_365_pct", "91-365 days"), ("d366_730_pct", "1-2 years"), ("gt730d_pct", "over 2 years")]
    fig = new_fig(10.4, 5.2, "Update recency by segment and store",
                  "Share of apps by time since the last update (days before 11 Dec 2026)")
    segs = GYM_SEGMENTS + [MM]
    for k, (scope, label) in enumerate((("universe, all tiers", "All apps in the universe"), ("universe, tier 1-2", "Tier 1-2 apps (leaders and established)"))):
        ax = add_axes(fig, 2.3 + k * 4.05, 0.95, 3.55, 3.05)
        ax.set_xlim(0, 100)
        ys, labels, y = [], [], 0
        for s in segs:
            for store in ("app_store", "google_play"):
                r = U[(U.scope == scope) & (U.segment == s) & (U.store == store)].iloc[0]
                x0 = 0
                for i, (col, _) in enumerate(buckets):
                    v = float(r[col])
                    if v > 0:
                        hbar(ax, y, x0, x0 + v, 0.62, ORD5[i], rounded=False)
                        if x0 > 0:
                            ax.plot([x0, x0], [y - 0.31, y + 0.31], color=SURFACE, linewidth=1.2, zorder=4)
                        if i == 0 and v >= 12:
                            ax.text(x0 + 1.5, y, f"{v:.0f}%", va="center", ha="left", fontsize=7.8, color="#ffffff", zorder=5)
                    x0 += v
                ys.append(y)
                labels.append(f"{SEG_NAME[s].replace(' home workout', '')}  ·  {'iOS' if store == 'app_store' else 'Play'}  ({int(r.apps_dated):,})")
                y += 1
            y += 0.45
        ax.set_ylim(y - 0.85, -0.6)
        style_h(ax, "Share of apps (%)")
        ax.set_xticks([0, 25, 50, 75, 100])
        ax.set_yticks(ys)
        ax.set_yticklabels(labels if k == 0 else [f"({l.split('(')[-1]}" for l in labels], color=INK, fontsize=8)
        ax.set_title(label, fontsize=9, color=INK, loc="left", pad=8, fontweight="medium")
    legend_row(fig, 0.16, 5.2 - 0.80, [(lab, ORD5[i]) for i, (_, lab) in enumerate(buckets)])
    footer(fig, "ios_universe.csv (current version date), gp_universe.csv (\"Updated on\"), stats_update_recency.csv.",
           "Number of dated apps in brackets. The white figure is the share updated within 30 days. Segments and tiers are the harvesters' classification.")
    save(fig, "07_update_recency.png", "Update recency",
         "Share of apps by time since their last update, for each segment and store, for all apps and for tier 1-2 apps.",
         "Leaders ship constantly: 64-73% of tier 1-2 trackers and AI planners were updated within 30 days and 77-93% within 90 days on either store; mass-market home-workout apps on iOS are the stale group (35% untouched for over two years).",
         "cross_store/stats_update_recency.csv")


def chart_08(IU, GU):
    fig = new_fig(10.4, 4.9, "Distribution of average ratings, gym / strength apps",
                  "Apps of the three gym segments with at least 50 ratings; bins of 0.1 stars; apps below 3.0 are pooled in the first bar")
    bins = np.round(np.arange(2.9, 5.0001, 0.1), 1)
    out = {}
    for k, (label, vals, src) in enumerate((
            ("App Store: US average rating", n(IU[(IU.segment.isin(GYM_SEGMENTS)) & (IU.available_us == "1") & (n(IU.us_rating_count) >= 50)].us_rating), "iOS"),
            ("Google Play: US storefront score", n(GU[(GU.segment.isin(GYM_SEGMENTS)) & (n(GU.ratings) >= 50)].score), "Play"))):
        ax = add_axes(fig, 0.75 + k * 5.1, 0.95, 4.45, 2.8)
        vals = vals.dropna()
        v = vals.clip(lower=2.95)
        hist, edges = np.histogram(v, bins=bins)
        share = 100 * hist / len(v)
        ax.set_xlim(2.85, 5.05)
        ax.set_ylim(0, 31)
        style_v(ax, "Share of apps (%)")
        ax.set_yticks([0, 10, 20, 30])
        for h_, e in zip(share, edges[:-1]):
            vbar(ax, e + 0.05, 0, h_, 0.078, C_ST, r_css=3)
        med = float(vals.median())
        ax.axvline(med, color=INK2, linewidth=1.5, linestyle=(0, (4, 2.7)), zorder=5)
        ax.text(med - 0.03, 29.3, f"median {med:.2f}", ha="right", va="center", fontsize=8, color=INK)
        ax.set_xticks([2.95, 3.5, 4.0, 4.5, 5.0])
        ax.set_xticklabels(["<3.0", "3.5", "4.0", "4.5", "5.0"])
        ax.set_xlabel("Average rating (stars)", fontsize=8.3, labelpad=6)
        ax.set_title(f"{label}  ({len(v):,} apps)", fontsize=9, color=INK, loc="left", pad=8, fontweight="medium")
        out[src] = (len(v), med, round(100 * float((vals >= 4.5).mean()), 1), round(100 * float((vals < 4.0).mean()), 1))
    footer(fig, "ios_universe.csv (US average rating), gp_universe.csv (score shown in the US storefront), stats_rating_by_segment.csv.",
           "One series per panel (tracker, AI planner and programs / coaching pooled). Apps with fewer than 50 ratings are left out as too noisy.")
    save(fig, "08_rating_distribution.png", "Rating distribution",
         "Histogram of store-reported average ratings for gym-segment apps with at least 50 ratings: iOS US rating and Google Play score.",
         f"Ratings are compressed at the top: the median is {out['iOS'][1]:.2f} on iOS ({out['iOS'][2]:.0f}% of apps at 4.5 or more) and {out['Play'][1]:.2f} on Google Play "
         f"({out['Play'][2]:.0f}%); a 4.5 average is ordinary, and Google Play scores sit lower and spread wider.",
         "cross_store/stats_rating_by_segment.csv")
    return out


def first_price(s):
    s = s.replace(",", "")
    m = re.search(r"(\d+(?:\.\d+)?)", s)
    if not m or re.match(r"\s*(not|none|n/a)", s.strip().lower()):
        return np.nan
    return float(m.group(1))


def chart_09(R):
    PM = read(os.path.join(PRICING, "pricing_matrix.csv"))
    PM = PM[PM.currency_country.str.startswith("USD")].copy()
    PM["monthly_usd"], PM["annual_usd"] = PM.monthly.map(first_price), PM.annual.map(first_price)
    reg = {r.pm_app: r.segment for r in R.itertuples() if r.pm_app}
    lab = {"Strength tracker": "strength_tracker", "AI / adaptive planner": "ai_planner", "Programs / coaching / creator": "programs_coaching", "Mass-market": MM}
    PM["seg"] = [lab.get(s) or reg.get(a) for s, a in zip(PM.segment, PM.app)]
    PM = PM[PM.seg.notna()]
    PM.to_csv(os.path.join(OUT, "chart_price_points.csv"), index=False, columns=["app", "segment", "seg", "monthly", "annual", "monthly_usd", "annual_usd", "source_url"], lineterminator="\n")
    fig = new_fig(10.6, 5.85, "US price points by segment (monthly and annual plans)",
                  "One dot per app with a listed price; first listed price point, lower bound of ranges; log scale; free apps omitted")
    segs = ["strength_tracker", "ai_planner", "programs_coaching", MM]
    short = {"strength_tracker": "Strength tracker", "ai_planner": "AI / adaptive planner", "programs_coaching": "Programs / coaching", MM: "Mass-market"}
    notes = {}
    # outlier labels: app -> (dx, dy in points, ha)
    place = {("monthly_usd", "Future"): (5, -9, "left"), ("monthly_usd", "Trainwell"): (-5, -9, "right"),
             ("annual_usd", "Future"): (0, -10, "center"), ("annual_usd", "Dr. Muscle"): (7, 0, "left"),
             ("annual_usd", "JuggernautAI"): (4, -11, "center"), ("annual_usd", "RP Hypertrophy"): (-4, 10, "center")}
    for k, (col, label, lo, hi, ticks) in enumerate((("monthly_usd", "Monthly plan (USD per month)", 0.8, 480, [1, 2, 5, 10, 20, 50, 100, 200, 400]),
                                                     ("annual_usd", "Annual plan (USD per year)", 4, 1600, [5, 10, 20, 50, 100, 200, 400, 1000]))):
        ax = add_axes(fig, 1.95 + k * 4.35, 1.2, 3.9, 3.5)
        ax.set_xscale("log")
        ax.set_xlim(lo, hi)
        ax.set_ylim(3.55, -0.75)
        style_h(ax, label)
        ax.set_xticks(ticks)
        ax.set_xticklabels([f"${t:,}" for t in ticks])
        ax.xaxis.set_minor_locator(matplotlib.ticker.NullLocator())
        for i, s in enumerate(segs):
            d = PM[(PM.seg == s) & (PM[col] > 0)].sort_values(col)
            rng = np.random.default_rng(11 + i)
            jit = rng.uniform(-0.2, 0.2, len(d))
            ax.scatter(d[col], i + jit, s=34, color=SEG_COLOR[s] if s != MM else C_OTHER, edgecolor=SURFACE, linewidth=1.2, zorder=4)
            if len(d):
                med = float(d[col].median())
                ax.plot([med, med], [i - 0.33, i + 0.33], color=INK, linewidth=1.4, zorder=5)
                ax.text(med, i - 0.42, f"median ${med:,.2f}".replace(".00", ""), ha="center", va="bottom", fontsize=7.6, color=INK)
                notes[(col, s)] = (len(d), med, float(d[col].min()), float(d[col].max()))
                for r, j in zip(d.itertuples(), jit):
                    nm = r.app.split(" (")[0]
                    if (col, nm) in place:
                        dx, dy, ha = place[(col, nm)]
                        ax.annotate(nm, (getattr(r, col), i + j), xytext=(dx, dy), textcoords="offset points", ha=ha, va="center", fontsize=7.2, color=INK2)
        ax.set_yticks(range(4))
        ax.set_yticklabels([short[s] for s in segs] if k == 0 else [""] * 4, color=INK)
    footer(fig, "pricing/pricing_matrix.csv (US rows; App Store in-app purchase lists and vendor pages, note 04), chart_price_points.csv.",
           "Segment labels are the pricing matrix's own; apps it lists as 'other' take the registry segment. Black tick = median of the dots in the row.\n"
           "Colours as in the other charts; mass-market is grey here so that no more than three hues share a dot plot.")
    m = notes
    save(fig, "09_price_points_by_segment.png", "Price points by segment",
         "US monthly and annual plan prices for the apps in the pricing matrix, grouped by segment, with the row median.",
         f"Median monthly / annual price: trackers ${m[('monthly_usd', 'strength_tracker')][1]:.2f} / ${m[('annual_usd', 'strength_tracker')][1]:.2f}, "
         f"AI planners ${m[('monthly_usd', 'ai_planner')][1]:.2f} / ${m[('annual_usd', 'ai_planner')][1]:.2f}, "
         f"programs / coaching ${m[('monthly_usd', 'programs_coaching')][1]:.2f} / ${m[('annual_usd', 'programs_coaching')][1]:.2f}; "
         "human coaching (Future, Trainwell) costs about ten times more.",
         "cross_store/chart_price_points.csv (from pricing/pricing_matrix.csv)")
    return notes


def chart_10(R):
    d = R[(R.in_gym_strength_set == "1") & (R.skew_vs_median_ratio != "")].copy()
    d["x"], d["y"], d["k"] = n(d.ios_rating_count_5_storefronts), n(d.gp_ratings), n(d.skew_vs_median_ratio)
    med = float((d.y / d.x).median())
    fig = new_fig(8.6, 7.7, "Platform skew: Google Play ratings against App Store ratings",
                  "Dual-store gym / strength apps with at least 100 ratings on each store; log scales")
    aw, ah = 7.3, 5.25
    ax = add_axes(fig, 0.85, 1.3, aw, ah)
    ax.set_xscale("log")
    ax.set_yscale("log")
    lo, hi = 80, 3.0e6
    ax.set_xlim(lo, hi)
    ax.set_ylim(lo, hi)
    ax.grid(True, which="major", color=GRID, linewidth=0.6)
    ax.tick_params(axis="both", length=0, pad=4)
    ax.spines["left"].set_color(AXIS)
    ang = float(np.degrees(np.arctan(ah / aw)))
    xs = np.array([lo, hi])
    ax.plot(xs, xs * med, color=INK2, linewidth=1.5, linestyle=(0, (4, 2.7)), zorder=2)
    for f in (4, 0.25):
        ax.plot(xs, xs * med * f, color=AXIS, linewidth=1.2, linestyle=(0, (4, 2.7)), zorder=2)
    ax.text(2.8e6, 2.8e6 * med * 0.86, f"median ratio {med:.2f}", ha="right", va="top", fontsize=7.8, color=INK, rotation=ang, rotation_mode="anchor")
    ax.text(7.0e5, 7.0e5 * med * 4 * 1.16, "4× the median", ha="right", va="bottom", fontsize=7.4, color=INK2, rotation=ang, rotation_mode="anchor")
    ax.text(2.5e6, 2.5e6 * med * 0.25 * 0.86, "¼ of the median", ha="right", va="top", fontsize=7.4, color=INK2, rotation=ang, rotation_mode="anchor")
    ax.text(105, 1.9e6, "Above the line: stronger on Google Play", fontsize=8.2, color=INK2, ha="left", va="center")
    ax.text(hi * 0.88, 105, "Below the line: stronger on iOS", fontsize=8.2, color=INK2, ha="right", va="center")
    for s in GYM_SEGMENTS + [MM]:
        x = d[d.segment == s]
        ax.scatter(x.x, x.y, s=36, color=SEG_COLOR[s] if s != MM else C_OTHER, edgecolor=SURFACE, linewidth=1.3, zorder=4)
    # label -> (dx, dy in points, ha)
    lab = {"Symmetry": (7, 0, "left"), "Gym Workout Planner (Leap)": (-7, 0, "right"), "Gym WP": (-7, 0, "right"),
           "Queima Diária": (-7, 0, "right"), "Gymtone": (-7, 0, "right"), "BodBot": (-7, -3, "right"), "Lyfta": (7, -4, "left"),
           "Workout Trainer (Skimble)": (-7, 4, "right"), "Arise": (-7, 3, "right"), "Freeletics": (0, 9, "center"),
           "Muscle Booster": (-2, -10, "center"), "Hevy": (8, -5, "left"), "Nike Training Club": (-22, 10, "center"), "FitOn": (8, 0, "left"),
           "Liftoff": (8, 3, "left"), "StrongLifts 5x5": (-7, 6, "right"), "JEFIT": (-7, -5, "right"), "Strong": (-7, -4, "right"),
           "Gymverse": (8, 5, "left"), "Fitbod": (8, 5, "left"), "BODi": (8, -6, "left"), "Sweat": (-7, 0, "right"),
           "V Shred": (8, 0, "left"), "SHRED": (8, 0, "left"), "FitnessAI": (8, 0, "left"), "Alive (W. Simmons)": (8, -2, "left"),
           "Fitness & Bodybuilding (VGFIT)": (7, -8, "left"), "Peloton Strength+": (8, 0, "left")}
    for r in d[d.canonical_name.isin(lab)].itertuples():
        dx, dy, ha = lab[r.canonical_name]
        ax.annotate(r.canonical_name, (r.x, r.y), xytext=(dx, dy), textcoords="offset points", fontsize=7.4, color=INK, ha=ha, va="center", zorder=6)
    ax.set_xlabel("App Store ratings, sum of the US, GB, AU, CA and DE storefronts", fontsize=8.3, labelpad=6)
    ax.set_ylabel("Google Play ratings (worldwide)", fontsize=8.3, labelpad=6)
    for a in (ax.xaxis, ax.yaxis):
        a.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda v, _: {100: "100", 1000: "1K", 10000: "10K", 100000: "100K", 1000000: "1M"}.get(int(round(v)), "")))
        a.set_minor_locator(matplotlib.ticker.NullLocator())
    legend_row(fig, 0.16, 7.7 - 0.80, [(SEG_NAME[s], SEG_COLOR[s]) for s in GYM_SEGMENTS] + [("Gym variant of a mass-market publisher", C_OTHER)], marker="dot")
    footer(fig, "cross_store_registry.csv, stats_platform_skew.csv (ios_apps_master.csv, gp_apps_master.csv, spot-check listings).",
           "The axes differ in geography (five iOS storefronts against worldwide), so only the distance from the dashed median line is read as skew.\n"
           "Apps whose home market lies outside the five iOS storefronts look more Play-skewed than they are.")
    cnt = d.platform_skew.value_counts().to_dict()
    st = d[d.segment == "strength_tracker"].platform_skew.value_counts().to_dict()
    pc = d[d.segment == "programs_coaching"].platform_skew.value_counts().to_dict()
    save(fig, "10_platform_skew_scatter.png", "Platform-skew scatter",
         f"Each dot is one of {len(d)} dual-store gym / strength apps: App Store ratings in five storefronts against Google Play worldwide ratings, with the median ratio ({med:.2f}) and the 4x and 1/4 bands.",
         f"Trackers lean to Google Play ({st.get('far stronger on Google Play', 0)} of {sum(st.values())} above the 4x band, {st.get('far stronger on iOS', 0)} below 1/4) and programs / coaching to iOS "
         f"({pc.get('far stronger on iOS', 0)} of {sum(pc.values())} below 1/4); Symmetry, Gym WP and Leap's gym planner are the extreme Play cases, FitnessAI, SHRED and Alive the extreme iOS ones.",
         "cross_store/stats_platform_skew.csv")
    return med


def chart_11(C):
    fig = new_fig(8.6, 5.3, "Concentration: share of each segment held by its largest apps",
                  "Whole store universe of the segment (all tiers); App Store rows use US rating counts, Google Play rows use installs")
    ax = add_axes(fig, 3.05, 0.95, 5.1, 3.2)
    ax.set_xlim(0, 100)
    bands = [("Top 5 apps", ORD4[0]), ("Ranks 6-10", ORD4[1]), ("Ranks 11-20", ORD4[2]), ("All other apps", ORD4[3])]
    ys, labels, y = [], [], 0
    for store, metric, tag in (("app_store", "US rating count", "iOS"), ("google_play", "installs (worldwide)", "Play")):
        for s in GYM_SEGMENTS + [MM]:
            r = C[(C.store == store) & (C.segment == s) & (C.metric == metric) & C.scope.str.contains("universe")].iloc[0]
            t5, t10, t20 = float(r.top5_share_pct), float(r.top10_share_pct), float(r.top20_share_pct)
            vals = [t5, t10 - t5, t20 - t10, 100 - t20]
            x0 = 0
            for i, v in enumerate(vals):
                hbar(ax, y, x0, x0 + v, 0.62, bands[i][1], rounded=False)
                if x0 > 0:
                    ax.plot([x0, x0], [y - 0.31, y + 0.31], color=SURFACE, linewidth=1.2, zorder=4)
                if i == 0:
                    ax.text(x0 + 1.5, y, f"{v:.0f}%", va="center", ha="left", fontsize=7.8, color="#ffffff", zorder=5)
                x0 += v
            ys.append(y)
            labels.append(f"{SEG_NAME[s].replace(' home workout', '')}  ·  {tag}  ({int(r.apps):,} apps)")
            y += 1
        y += 0.6
    ax.set_ylim(y - 1.0, -0.6)
    style_h(ax, "Share of the segment's total (%)")
    ax.set_xticks([0, 25, 50, 75, 100])
    ax.set_yticks(ys)
    ax.set_yticklabels(labels, color=INK)
    legend_row(fig, 0.16, 5.3 - 0.80, bands)
    footer(fig, "ios_universe.csv (US storefront), gp_universe.csv, stats_concentration.csv.",
           "The white figure is the top-5 share. iOS counts are US ratings and Play counts are worldwide installs: compare the shape of each row, not the totals.")
    save(fig, "11_concentration_by_segment.png", "Concentration by segment",
         "Share of each segment's US ratings (App Store) or installs (Google Play) held by the top 5, ranks 6-10, ranks 11-20 and all other apps.",
         "Five apps hold 71% of tracker ratings on iOS and 58% of tracker installs on Google Play; AI planners are the most concentrated (top 5: 74% and 86%); on iOS the 1,448 trackers outside the top 20 share 10% of ratings.",
         "cross_store/stats_concentration.csv")


def chart_12(N):
    fig = new_fig(10.6, 5.45, "Fastest-rising newcomers: ratings gathered per month of life",
                  "Gym / strength apps first released since 1 January 2025; top 12 per store; months counted from the store release date (minimum 1)")
    for k, (store, label, xl) in enumerate((("app_store", "App Store: US ratings per month", "US ratings per month since release"),
                                            ("google_play", "Google Play: worldwide ratings per month", "Worldwide ratings per month since release"))):
        d = N[(N.store == store) & (N.group == "gym_strength")].head(12).copy()
        d["v"] = n(d.ratings_per_month)
        ax = add_axes(fig, 2.3 + k * 5.25, 0.95, 2.7, 3.2)
        ax.set_xlim(0, d.v.max() * 1.22)
        ax.set_ylim(len(d) - 0.5, -0.5)
        style_h(ax, xl)
        tick_compact(ax)
        ax.xaxis.set_major_locator(matplotlib.ticker.MaxNLocator(4))
        sx, _ = px_per_data(ax)
        R_ = REG
        seg_by_id = dict(zip(R_.ios_app_id if store == "app_store" else R_.gp_app_id, R_.segment))
        for i, r in enumerate(d.itertuples()):
            seg = seg_by_id.get(r.app_id) or r.store_segment
            hbar(ax, i, 0, r.v, 0.62, SEG_COLOR.get(seg, C_OTHER))
            ax.text(r.v + 6 / sx * DPI / 96, i, compact(r.v), va="center", ha="left", fontsize=8, color=INK)
        ax.set_yticks(range(len(d)))
        ax.set_yticklabels([f"{(a if len(a) <= 24 else a[:23] + '…')}  ·  {rel[:7]}" for a, rel in zip(d.app, d.released)], color=INK)
        ax.set_title(label, fontsize=9, color=INK, loc="left", pad=8, fontweight="medium")
    legend_row(fig, 0.16, 5.45 - 0.80, [(SEG_NAME[s] + (" (gym variant)" if s == MM else ""), SEG_COLOR[s]) for s in GYM_SEGMENTS + [MM]])
    footer(fig, "ios_universe.csv, gp_universe.csv, leaderboard_newcomers.csv.",
           "Row labels give the release month on that store. The two panels use different counts (US ratings against worldwide ratings) and different scales.")
    save(fig, "12_newcomers_ratings_per_month.png", "Fastest-rising newcomers",
         "The 12 gym / strength apps released since January 2025 that gathered the most ratings per month of life on each store.",
         "Symmetry, Arise and Gymtone gather 10K-22K Google Play ratings a month, far above any iOS newcomer (Arise about 1K, MacroFactor Workouts about 470 US ratings a month); only 14 iOS and 6 Google Play gym / strength newcomers exceed 100 ratings a month.",
         "cross_store/leaderboard_newcomers.csv")


REG = None


def main():
    global REG
    R = read(os.path.join(OUT, "cross_store_registry.csv"))
    REG = R
    chart_01_02(R)
    chart_03(read(os.path.join(OUT, "leaderboard_search_visibility.csv")))
    CC = read(os.path.join(OUT, "stats_chart_composition.csv"))
    chart_04(CC)
    chart_05(CC)
    chart_06(read(os.path.join(OUT, "stats_release_years.csv")))
    chart_07(read(os.path.join(OUT, "stats_update_recency.csv")))
    chart_08(read(os.path.join(IOS, "ios_universe.csv")), read(os.path.join(GP, "gp_universe.csv")))
    notes = chart_09(R)
    chart_10(R)
    chart_11(read(os.path.join(OUT, "stats_concentration.csv")))
    chart_12(read(os.path.join(OUT, "leaderboard_newcomers.csv")))
    for k, v in notes.items():
        print("price", k, v)
    # captions
    lines = ["# Figure captions: cross-store registry of gym / strength workout apps", "",
             "Data as of 11 December 2026. All figures are built by `research_data/Gym workout apps store research/scripts/xs_04_charts.py` "
             "from the tables in `research_data/Gym workout apps store research/cross_store/`. Store values are store-reported; segments, tiers, "
             "matches and rankings are analyst inference. iOS rating counts are per country (US unless stated) and Google Play installs and "
             "ratings are worldwide, so the two are never compared as like for like.", "",
             "| # | File | What it shows | One-line takeaway | Table behind the chart |", "|---|---|---|---|---|"]
    for i, (name, title, shows, takeaway, table) in enumerate(CAPTIONS, 1):
        lines.append(f"| {i} | `{name}` | **{title}.** {shows} | {takeaway} | `{table}` |")
    lines += ["", "Colour key used in every chart: strength tracker blue, AI planner orange, programs / coaching aqua, mass-market yellow (grey in the two dot plots, 09 and 10, so that no more than three hues share a dot plot), "
              "niche discipline pink, other grey; ordered buckets use a single blue ramp (darker = larger or more recent). "
              "Palettes were checked for colour-vision-deficiency separation with the dataviz validator; values that matter are also printed as labels "
              "or available in the table named in the last column."]
    with open(os.path.join(FIG_DIR, "captions.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print("wrote reports/figures/captions.md")


if __name__ == "__main__":
    main()
