#!/usr/bin/env python3
"""b2b_review_themes.py - theme-tag the cached App Store review samples of gym-chain / coaching-platform apps.

Input : <scratchpad>/raw/b2b/ios_reviews/rev_<app_id>_<cc>_p<n>.json  (App Store RSS, b2b_ios_fetch.py)
        <scratchpad>/raw/b2b/gp_reviews/<appId>__<cc>_<lang>.json     (Google Play, b2b_gp_fetch.mjs)
        Both caches hold rating, text, date and version only; no author names are stored.
Output: DATA/b2b/gym_app_review_sample.csv  - one row per store x app x storefront with sample size, date range, mean
        rating, share of 1-2 star reviews, and the share of reviews carrying each theme. Aggregates only: no
        review text and no reviewer identifiers are written.

Themes: the project's shared theme dictionary (README section 4, same names) plus five channel-specific tags
prefixed x_ (access / check-in, class booking, workout tracking or plans, crowd meter, membership admin).
Keyword lists were extended with German and Portuguese terms because DE and BR storefronts are sampled.
A review can carry several themes. Matching is case-insensitive substring / regex on title + text.
"""
import csv
import glob
import json
import os
import re
import statistics
import sys

RAW = os.environ.get("B2B_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/b2b")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "b2b", "gym_app_review_sample.csv")

THEMES = {
    "pricing_paywall": r"price|expensive|subscription|paywall|premium|\bpay\b|free version|lifetime|\bcost|worth|teuer|abo\b|caro|assinatura",
    "billing_cancel_refund": r"cancel|refund|charged|trial|billing|renew|scam|unauthori[sz]ed|kündig|abbuch|cobran|reembolso",
    "ads": r"\bads?\b|advert|commercial|werbung|anúncio|propaganda",
    "bugs_crashes": r"crash|\bbug|freez|glitch|broken|error|doesn'?t work|not working|won'?t (load|open|work)|keeps (logging|kicking|crashing)|absturz|fehler|funktioniert nicht|trava|não funciona|erro\b|bugad",
    "data_loss_sync": r"\blost\b|sync|backup|deleted|disappear|restore|verloren|sumiu|perdi",
    "export_import": r"export|import|\bcsv\b|transfer|migrat",
    "logging_ux_speed": r"easy to use|intuitive|simple|clunky|confusing|interface|too many (taps|clicks)|quick|user[- ]friendly|übersichtlich|einfach|fácil|intuitiv|prático",
    "exercise_library": r"exercise library|custom exercise|videos?\b|animation|instruction|\bform\b|übung|exercício|vídeo",
    "programs_plans": r"program|routine|\bplans?\b|template|\bsplit\b|ppl|5x5|trainingsplan|treino|ficha",
    "progress_analytics": r"progress|chart|graph|stats|\bprs?\b|record|history|1rm|fortschritt|evolução|histórico",
    "ai_recommendations": r"\bai\b|algorithm|recommend|generated|personali[sz]ed|adaptive|\bki\b|inteligência artificial",
    "wearables": r"apple watch|\bwatch\b|wear os|garmin|fitbit|whoop|heart ?rate|otbeat|myzone",
    "integrations_health": r"apple health|health connect|google fit|strava|myfitnesspal|healthkit",
    "social_community": r"friend|social|feed|share|community|leaderboard|challenge|freund|amig|desafio",
    "coaching_human": r"coach|trainer|accountab|personal\b",
    "motivation_results": r"motivat|results|gains|stronger|lost weight|consisten|streak|motiv",
    "content_quality": r"classes|instructor|video quality|music|variety|kurse|aulas",
    "customer_support": r"support|customer service|response|e-?mail|kundenservice|atendimento|suporte",
    "account_login": r"log ?in|account|sign ?in|password|anmeld|einloggen|passwort|senha|entrar na conta|logar",
    "performance_battery": r"slow|\blag|battery|loading|langsam|lento|demora",
    "feature_requests": r"wish|please add|would be nice|missing|\bneed|should (add|have|be able)|bitte|fehlt|poderia|falta",
    "updates_redesign": r"update|new version|redesign|changed|used to|aktualisierung|atualiza",
    "offline": r"offline|no internet|sem internet",
    "timers_tools": r"rest timer|plate calc|superset|warm-?up|\brpe\b|timer|cronômetro",
    "nutrition": r"meal|calorie|macro|\bdiet|nutri|ernährung|dieta",
    "beginners": r"beginner|new to the gym|just started|anfänger|iniciante",
    # channel-specific extensions
    "x_access_checkin": r"check[- ]?in|qr|scan|barcode|\bdoor|entry|key ?fob|\bpass\b|\bpin\b|get in(to)? the gym|access|einlass|zutritt|catraca|entrada|acesso",
    "x_class_booking": r"\bbook|class\b|classes|reserv|waitlist|schedule|timetable|kurs|buchen|agend|aula",
    "x_workout_tracking": r"(log|track|record)(ging|ing|ed)? (my |your |the |a |an )?(workout|exercise|set|rep|weight|lift|progress|training)|workout (log|track|plan|history|builder)|\bsets?\b.{0,20}\breps?\b|\breps?\b|training plan|workout plan|routine|trainingsplan|ficha de treino|meu treino|cargas?\b|séries",
    "x_crowd": r"crowd|how busy|\bbusy\b|capacity|attendance tracker|occupancy|auslastung|lotaç",
    "x_membership_admin": r"membership|freeze|upgrade|direct debit|mitglied|vertrag|mensalidade|plano\b|matrícula",
}
RX = {k: re.compile(v, re.I) for k, v in THEMES.items()}

NAMES = {
    "399857015": "Planet Fitness", "1192326768": "Life Time Digital", "398210959": "Crunch Fitness", "1598355340": "AF App",
    "1291447822": "24GO by 24 Hour Fitness", "376098999": "LA Fitness Mobile", "1424351827": "Orangetheory Fitness",
    "1589180129": "Snap Fitness", "1322364290": "EGYM Fitness", "976506047": "Technogym", "588860938": "PureGym",
    "1444707310": "The Gym Group", "1037992616": "David Lloyd Clubs", "1588263601": "Basic-Fit", "1612191369": "Plus Fitness Member",
    "1474760146": "Club Lime", "1217794588": "cult.fit", "1308265270": "Smart Fit App", "1499842546": "Fitness First Germany",
    "1206433997": "MySports", "516851502": "ABC Trainerize", "1439127794": "TrueCoach", "955074569": "TrainHeroic",
    "1438926364": "Everfit",
    "com.planetfitness": "Planet Fitness", "com.eokoe.smartfitcoach": "Smart Fit", "fit.cure.android": "cult.fit",
    "com.basicfit.trainingApp": "Basic-Fit", "com.puregym": "PureGym", "com.netpulse.mobile.thegymgroup": "The Gym Group",
    "com.gympass": "Wellhub (Gympass)", "io.noexcuse.android": "MySports", "com.netpulse.mobile.netpulsefitness": "EGYM Fitness",
    "com.anytimefitness.userapp": "AF App", "io.a24go.android.dev": "24GO by 24 Hour Fitness",
    "com.trainerize.Trainerize": "ABC Trainerize", "com.hevycoach.app": "Hevy Coach", "co.truecoach.client": "TrueCoach",
    "com.TrainHeroic.TrainHeroic": "TrainHeroic", "com.everfit": "Everfit", "br.com.fitastic.appaluno": "Next Fit",
    "com.technogym.tgapp": "Technogym",
}


def main():
    groups = {}
    for f in sorted(glob.glob(os.path.join(RAW, "ios_reviews", "rev_*_p*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        groups.setdefault(("ios", d["app_id"], d["country"]), []).extend(d["reviews"])
    for f in sorted(glob.glob(os.path.join(RAW, "gp_reviews", "*.json"))):
        d = json.load(open(f, encoding="utf-8"))
        groups.setdefault(("play", d["app_id"], d["country"]), []).extend(d["reviews"])
    cols = ["store", "app_id", "app", "storefront", "n_reviews", "first_date", "last_date", "mean_rating", "share_1_2_star",
            "share_5_star", "mean_rating_x_workout_tracking", "mean_rating_x_access_checkin"] + list(THEMES)
    rows = []
    for (store, aid, cc), revs in sorted(groups.items(), key=lambda kv: (NAMES.get(kv[0][1], kv[0][1]), kv[0][0], kv[0][2])):
        n = len(revs)
        if not n:
            continue
        tagged = []
        for r in revs:
            txt = (r.get("title", "") + " " + r.get("text", ""))
            tagged.append({k: bool(rx.search(txt)) for k, rx in RX.items()})
        ratings = [r["rating"] for r in revs]
        dates = sorted(r["updated"][:10] for r in revs if r.get("updated"))

        def mean_for(theme):
            xs = [r["rating"] for r, t in zip(revs, tagged) if t[theme]]
            return round(statistics.mean(xs), 2) if len(xs) >= 5 else ""
        row = {"store": store, "app_id": aid, "app": NAMES.get(aid, aid), "storefront": cc, "n_reviews": n,
               "first_date": dates[0] if dates else "", "last_date": dates[-1] if dates else "",
               "mean_rating": round(statistics.mean(ratings), 2),
               "share_1_2_star": round(sum(1 for x in ratings if x <= 2) / n, 3),
               "share_5_star": round(sum(1 for x in ratings if x == 5) / n, 3),
               "mean_rating_x_workout_tracking": mean_for("x_workout_tracking"),
               "mean_rating_x_access_checkin": mean_for("x_access_checkin")}
        for k in THEMES:
            row[k] = round(sum(1 for t in tagged if t[k]) / n, 3)
        rows.append(row)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    print("wrote", os.path.normpath(OUT), len(rows), "rows")
    if "--print" in sys.argv:
        for r in rows:
            print("%-4s %-26s %s n=%3d %s..%s mean=%.2f low=%.0f%% | track=%.0f%% (mean %s) access=%.0f%% (mean %s) booking=%.0f%% bugs=%.0f%% login=%.0f%% billing=%.0f%% member=%.0f%% crowd=%.0f%%" % (
                r["store"], r["app"][:26], r["storefront"], r["n_reviews"], r["first_date"], r["last_date"], r["mean_rating"],
                100 * r["share_1_2_star"], 100 * r["x_workout_tracking"], r["mean_rating_x_workout_tracking"],
                100 * r["x_access_checkin"], r["mean_rating_x_access_checkin"], 100 * r["x_class_booking"],
                100 * r["bugs_crashes"], 100 * r["account_login"], 100 * r["billing_cancel_refund"],
                100 * r["x_membership_admin"], 100 * r["x_crowd"]))


if __name__ == "__main__":
    main()
