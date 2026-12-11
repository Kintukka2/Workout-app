#!/usr/bin/env python3
"""Build the strength-tracker review corpus from the cached store responses
(notes 14, reviews as collected on 11 December 2026).

Input : RAW/ios/*.json.gz (reviews_trackers_01_fetch_ios.py)
        RAW/gp/*.json     (reviews_trackers_02_fetch_gp.mjs)
Output: ../reviews/trackers/reviews_trackers.jsonl.gz

One JSON object per unique review with the fields required by the brief
  store, country, app, app_id, rating, date, version, title, text, thumbs_up,
  developer_reply, reply_date
plus three helper fields
  sample      which sort order(s) returned the review: "recent", "helpful" or
              "recent+helpful".  Statistics about volume, trend and star mix
              use the recency samples only; the "helpful" sample is biased
              towards old, long and critical reviews.
              Google Play only: "recent_ext" (or "recent_ext+helpful") marks
              reviews beyond the first 900 newest, fetched for five
              high-volume apps (Hevy, Liftoff, Symmetry, Lyfta, BG.Studio) so
              that the 90-day / 12-month windows are covered.  They are used
              for time series, version and trend statistics, NOT for theme
              shares or pooled cross-app statistics (those use the core
              "recent" sample so that no app dominates).
  vote_count  App Store only: total helpfulness votes (thumbs_up holds
              im:voteSum, the feed's net helpful-vote figure).
  rid         12-hex content hash (store|app_id|country|date|text) used to
              join quotes_trackers.csv back to the corpus.  It is NOT the
              store's review id.

No reviewer names, avatars, profile links or store review ids are written.
E-mail addresses inside review or reply text are replaced by "[email]"; names in
reply greetings and sign-offs and reviewers' own signatures by "[name]" /
"[staff]" (see scrub_reply and scrub_signature).
The App Store reviews RSS does not expose developer responses, so
developer_reply / reply_date are always null for store == "app_store".
"""
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get("REVIEWS_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_trackers")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "trackers"))
OUT = os.path.join(OUT_DIR, "reviews_trackers.jsonl.gz")
CFG = json.load(open(os.path.join(HERE, "reviews_trackers_apps.json"), encoding="utf-8"))
CORE_NEWEST = 900  # Google Play: size of the core "newest" sample per app (6 requests of 150)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def scrub(s):
    if s is None:
        return None
    s = EMAIL.sub("[email]", str(s))
    s = s.replace("\r\n", "\n").replace("\r", "\n").strip()
    return s or None


# --- developer replies: people's names -------------------------------------------------------
# The fetch script already removes the reviewer's CURRENT display name from the reply.  Replies
# written to a reviewer whose display name has since changed (or was anonymised by the store to
# "A Google user") can still open with the old first name ("Hi Greg - ..."), so every capitalised
# name directly after a greeting is redacted here as well.  Support-staff first names in sign-offs
# ("Best, <name>", "//<name>", "<name> from the X team") are replaced by "[staff]": they are
# people's names with no analytic value.
_L = r"[^\W\d_]"
_NAME = rf"[A-Z\u00C0-\u00DE]{_L}*(?:['’.-]{_L}+)*"
GREETING = re.compile(
    r"^(\s*(?i:hi|hello|hey|hiya|heya|dear|hola|greetings|good (?:morning|afternoon|evening|day)|thanks|thank you|thank u|thx|many thanks|"
    r"sorry|apologies|oh no|yikes|wow|awesome|great|cheers|welcome|much appreciated|appreciate it)"
    r"(?i:\s+(?:so much|very much|a lot|again|a ton|kindly))?[,\s]*)"   # only a comma / blank may separate greeting and name
    rf"({_NAME}(?:\s+{_NAME}){{0,2}})(?=[\s,!.:;)-]|$)")
GREETING_STOP = {
    "there", "and", "again", "all", "everyone", "everybody", "friend", "friends", "mate", "buddy", "team", "sir", "madam", "lifter", "user",
    "thanks", "thank", "sorry", "we", "i", "it", "our", "the", "this", "that", "yes", "no", "unfortunately", "glad", "great", "happy", "please",
    "you", "your", "for", "so", "very", "much", "a", "as", "if", "in", "on", "to", "hevy", "strong", "jefit", "liftoff", "lyfta", "repcount",
    "setgraph", "boostcamp", "stronglifts", "fitnotes", "symmetry", "alpha", "strengthlog", "macrofactor", "gym", "stronger", "google",
    "android", "apple", "ios", "premium", "pro", "could", "can", "what", "which", "when", "how", "have", "has", "is", "are", "was", "did", "do",
    "just", "its", "it's", "that's", "there's", "i'm", "we're", "we've", "i've", "would", "will", "currently", "at", "by", "from", "with",
    "not", "sounds", "love", "loved", "appreciate", "wow", "awesome", "well", "ok", "okay", "oh", "hmm", "hm", "sure", "absolutely",
    "definitely", "also", "any", "some", "good", "nice", "cool", "perfect", "amazing", "fantastic", "here", "now", "today", "hello", "hi",
    "hey", "five", "star", "stars", "while", "since", "after", "before", "once", "if", "but", "an", "of", "my", "let", "lets", "let's",
    "understood", "noted", "got", "being", "hearing", "hear", "happy", "wish", "may", "might", "most", "many", "more", "each", "every",
    "wear", "health", "play", "store", "workout", "workouts", "reviews", "review", "feedback", "really", "truly", "honestly", "actually",
    "indeed", "certainly", "totally", "hopefully", "luckily", "sadly", "although", "though", "however", "regarding", "about", "per",
    "agradecemos", "muchas", "gracias", "le", "nos", "lamentamos", "hola", "estimado", "estimada", "obrigado", "obrigada", "danke", "merci",
}
BRANDS = r"(?:Lyfta|Hevy|Strong|JEFIT|Jefit|Liftoff|Boostcamp|Setgraph|RepCount|StrengthLog|Symmetry|Stronger|Gym WP|Alpha Progression|MacroFactor|StrongLifts|Stronglifts)"
SIGNOFF_WORDS = (r"(?i:best regards|kind regards|warm regards|best wishes|all the best|best|regards|br|cheers|sincerely|thanks|thank you|mvh|"
                 r"vänliga hälsningar|med vänlig hälsning|hälsningar|un saludo|saludos|atentamente|cordialement|viele grüße|grüße|lg)")
FINAL_WORD_STOP = {"thanks", "cheers", "regards", "best", "enjoy", "team", "support", "pro", "premium", "discord", "inbox", "english",
                   "lyfta", "hevy", "strong", "jefit", "liftoff", "boostcamp", "setgraph", "repcount", "strengthlog", "symmetry", "stronger",
                   "macrofactor", "stronglifts", "android", "ios", "google", "apple", "settings", "feedback", "gracias", "saludos"}
SIGNOFFS = [
    (re.compile(rf"(//\s*){_NAME}(\s*)$"), r"\1[staff]\2"),
    (re.compile(rf"\b{_NAME}(,?\s+(?:(?:from|at|with|of|de|van|von|fra|från)\s+)?(?:the\s+)?{BRANDS}(?:\s+(?:[Tt]eam|[Ss]upport(?: [Tt]eam)?|app))?\s*[.!]?\s*)$"), r"[staff]\1"),
    (re.compile(rf"([–—-]\s*){_NAME}(,? (?i:co-?founder|founder|ceo|cto|developer|support)\b[^.!?]*)$"), r"\1[staff]\2"),
    (re.compile(rf"(\b{SIGNOFF_WORDS}[,!.]?\s+){_NAME}(?: {_NAME})?(\s*[.!]?\s*)$"), r"\1[staff]\2"),
    (re.compile(rf"(\s[-–—~]\s?){_NAME}(\s*)$"), r"\1[staff]\2"),
]
FINAL_WORD = re.compile(rf"([.!?)]\s+)({_NAME})(\s*[.!]?\s*)$")   # "... experiencing. Jason"
LOOSE_SIGNOFF = re.compile(rf"(\b(?:Best regards|Kind regards?|Best|BR|Cheers|Regards|Mvh)\s*[,/]?\s*)({_NAME})\b")
ROLE_AFTER_NAME = re.compile(rf"\b({_NAME})(\s*(?:,|—|–|-)\s*(?:(?i:co-?founder|founder|ceo)\b|{BRANDS} [Tt]eam\b))")
SLASH_NAME = re.compile(rf"(//\s*){_NAME}\b")


def scrub_reply(s):
    s = scrub(s)
    if not s:
        return s
    m = GREETING.match(s)
    if m:
        first = re.split(r"\s+", m.group(2))[0].lower().strip(".,")
        if first not in GREETING_STOP and "[" not in m.group(2):
            s = s[:m.start(2)] + "[name]" + s[m.end(2):]
    done = False
    for rx, rep in SIGNOFFS:
        s2 = rx.sub(rep, s)
        if s2 != s:
            s, done = s2, True
            break
    if not done:
        m = FINAL_WORD.search(s)
        if m and m.group(2).lower() not in FINAL_WORD_STOP and m.group(2).lower() not in GREETING_STOP:
            s = s[:m.start(2)] + "[staff]" + s[m.end(2):]
    # odd formats anywhere in the reply: "Best ,<name>", "BR/<name>", "<name>, Co-founder", "<name> — X team", "//<name> //"
    def _staff(m):
        return m.group(0) if m.group(2).lower() in (GREETING_STOP | FINAL_WORD_STOP) else m.group(1) + "[staff]"
    s = LOOSE_SIGNOFF.sub(_staff, s)
    s = ROLE_AFTER_NAME.sub(lambda m: "[staff]" + m.group(2), s)
    s = SLASH_NAME.sub(r"\1[staff]", s)
    return s


# --- review text: self-signatures -----------------------------------------------------------
# A handful of reviewers sign their review ("... -Alex", "Best regards, Lena", "My name is ...").
# These are reviewer names, so they are replaced by "[name]".  Conservative patterns only: an explicit
# sign-off word or a dash / tilde signature at the very end, or an explicit self-introduction.
SIG_STOP = {"kudos", "thanks", "thank", "edit", "update", "updated", "cheers", "enjoy", "peace", "recommended", "recommend", "love", "great", "awesome",
            "amazing", "perfect", "excellent", "best", "good", "nice", "done", "period", "end", "fin", "later", "bye", "yes", "nope", "nah", "lol", "team",
            "app", "ever", "guys", "everyone", "all", "you", "hevy", "strong", "jefit", "liftoff", "lyfta", "repcount", "setgraph", "boostcamp", "stronglifts",
            "fitnotes", "symmetry", "strengthlog", "macrofactor", "stronger", "android", "iphone", "apple", "google", "samsung", "pro", "premium", "free",
            "please", "fix", "bro", "dude", "man", "sir", "god", "wow", "nuff", "said", "simple", "easy", "legit", "facts", "truth", "win", "winner"}
_SIGN_WORD = r"\b(?:[Bb]est regards|[Kk]ind regards|[Ww]arm regards|[Rr]egards|[Rr]espectfully|[Ss]incerely|[Yy]ours truly|[Ss]igned)"
SIG_SIGNOFF = re.compile(rf"({_SIGN_WORD}[,!.]?\s+)({_NAME}(?:\s+{_NAME})?)(?=\s*[.!]?\s*(?:$|\d{{1,2}}/\d{{1,2}}/\d{{2,4}}))")
SIG_DASH = re.compile(rf"((?:^|\s)[-–—~]\s?)({_NAME}(?:\s+[A-Z]\.?)?|[A-Z]{{2,4}})(\s*[.!]?\s*)$")
SIG_INTRO = re.compile(rf"(\b(?:[Mm]y name is|[Mm]y name'?s|[Mm]i nombre es|[Mm]e llamo|[Mm]eu nome é)\s+)({_NAME}(?:\s+{_NAME})?)")


def scrub_signature(s, common=frozenset(), dash_rule=True):
    """common: lower-case words that are frequent in the corpus (never treated as a name);
    dash_rule: also treat a trailing "-Word" / "~ABC" as a signature (review bodies only, not titles)."""
    if not s:
        return s
    s = SIG_SIGNOFF.sub(lambda m: m.group(1) + "[name]", s)
    s = SIG_INTRO.sub(lambda m: m.group(1) + "[name]", s)
    if dash_rule:
        m = SIG_DASH.search(s)
        if m:
            tok = m.group(2).split()[0].lower().strip(".")
            if tok not in SIG_STOP and tok not in common:
                s = s[:m.start(2)] + "[name]" + s[m.end(2):]
    return s


def to_utc(s):
    """ISO timestamp with offset -> 'YYYY-MM-DDTHH:MM:SSZ' (UTC)."""
    if not s:
        return None
    d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def to_int(x):
    try:
        return int(x)
    except (TypeError, ValueError):
        return None


def content_rid(store, app_id, country, date, text):
    return hashlib.sha1(f"{store}|{app_id}|{country}|{date}|{text}".encode("utf-8")).hexdigest()[:12]


def load_ios():
    by_id = {a["ios_id"]: a for a in CFG["apps"] if a["ios_id"]}
    merged = {}  # (app_id, country, store_rid) -> record
    order = []
    for path in sorted(glob.glob(os.path.join(RAW, "ios", "*__p*.json.gz"))):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            c = json.load(f)
        m = c["_meta"]
        app = by_id[m["app_id"]]
        tag = "recent" if m["sort"] == "mostrecent" else "helpful"
        for e in c["body"]:
            key = (m["app_id"], m["country"], e["rid"])
            if key in merged:
                merged[key]["_tags"].add(tag)
                continue
            text = scrub(e.get("text"))
            date = to_utc(e.get("date"))
            rec = {
                "store": "app_store",
                "country": m["country"],
                "app": app["app"],
                "app_id": m["app_id"],
                "rating": to_int(e.get("rating")),
                "date": date,
                "version": e.get("version") or None,
                "title": scrub(e.get("title")),
                "text": text,
                "thumbs_up": to_int(e.get("vote_sum")),
                "developer_reply": None,
                "reply_date": None,
                "vote_count": to_int(e.get("vote_count")),
                "_tags": {tag},
            }
            merged[key] = rec
            order.append(key)
    return [merged[k] for k in order]


def load_gp():
    by_id = {a["gp_id"]: a for a in CFG["apps"] if a["gp_id"]}
    merged = {}
    order = []
    # newest first so that record order inside an app is recency order, then helpful, then extensions
    paths = sorted(glob.glob(os.path.join(RAW, "gp", "*__newest.json"))) + sorted(glob.glob(os.path.join(RAW, "gp", "*__helpful.json")))
    for path in paths:
        c = json.load(open(path, encoding="utf-8"))
        m = c["meta"]
        app = by_id[m["app_id"]]
        for i, e in enumerate(c["reviews"]):
            if m["sort"] == "newest":
                tag = "recent" if i < CORE_NEWEST else "recent_ext"
            else:
                tag = "helpful"
            key = (m["app_id"], e["rid"])
            if key in merged:
                merged[key]["_tags"].add(tag)
                continue
            rec = {
                "store": "google_play",
                "country": m["country"],
                "app": app["app"],
                "app_id": m["app_id"],
                "rating": to_int(e.get("score")),
                "date": to_utc(e.get("date")),
                "version": e.get("version") or None,
                "title": None,
                "text": scrub(e.get("text")),
                "thumbs_up": to_int(e.get("thumbs_up")),
                "developer_reply": scrub_reply(e.get("reply_text")),
                "reply_date": to_utc(e.get("reply_date")),
                "vote_count": None,
                "_tags": {tag},
            }
            merged[key] = rec
            order.append(key)
    return [merged[k] for k in order]


def write_store_ratings():
    """store_ratings_trackers.csv: the store-reported rating average and count per app / store /
    storefront, used as the all-time benchmark by the statistics script.
    App Store: iTunes lookup API (RAW/ios/lookup_{cc}.json.gz, fetched 11 Dec 2026).
    Google Play: android/gp_apps_master.json (listing fetched 11 Dec 2026): `score` is the average
    shown in the US storefront, hist_1..5 the ratings histogram; hist_mean is the plain mean of that
    histogram (own calculation)."""
    import csv
    rows = []
    for cc in ("us", "gb", "au"):
        path = os.path.join(RAW, "ios", f"lookup_{cc}.json.gz")
        if not os.path.exists(path):
            continue
        with gzip.open(path, "rt", encoding="utf-8") as f:
            c = json.load(f)
        by = {x["app_id"]: x for x in c["body"]}
        for a in CFG["apps"]:
            x = by.get(a["ios_id"] or "")
            if not x:
                continue
            if cc != "us" and cc not in a.get("ios_extra_countries", []):
                continue
            rows.append({"app": a["app"], "store": "app_store", "country": cc, "app_id": a["ios_id"],
                         "store_avg_rating": round(x["avg_rating"], 3) if x.get("avg_rating") is not None else "",
                         "store_rating_count": x.get("rating_count", ""), "store_written_reviews": "",
                         "hist_1": "", "hist_2": "", "hist_3": "", "hist_4": "", "hist_5": "", "hist_mean": "",
                         "current_version": x.get("version", ""), "current_version_released": (x.get("current_version_release_date") or "")[:10],
                         "source": f"itunes.apple.com/lookup?country={cc} (store-reported)", "as_of": c["_meta"]["fetched_at"][:10]})
    gp_master = os.path.normpath(os.path.join(HERE, "..", "android", "gp_apps_master.json"))
    if os.path.exists(gp_master):
        M = {x["app_id"]: x for x in json.load(open(gp_master, encoding="utf-8"))}
        for a in CFG["apps"]:
            x = M.get(a["gp_id"] or "")
            if not x:
                continue
            h = [x.get(f"hist_{i}") or 0 for i in range(1, 6)]
            hm = round(sum((i + 1) * v for i, v in enumerate(h)) / sum(h), 3) if sum(h) else ""
            rows.append({"app": a["app"], "store": "google_play", "country": "us", "app_id": a["gp_id"],
                         "store_avg_rating": x.get("score", ""), "store_rating_count": x.get("ratings", ""), "store_written_reviews": x.get("reviews", ""),
                         "hist_1": h[0], "hist_2": h[1], "hist_3": h[2], "hist_4": h[3], "hist_5": h[4], "hist_mean": hm,
                         "current_version": x.get("version", ""), "current_version_released": x.get("updated_date", ""),
                         "source": "android/gp_apps_master.json (store-reported listing, US storefront)", "as_of": (x.get("detail_fetched_at_utc") or "")[:10]})
    order = {a["app"]: a["order"] for a in CFG["apps"]}
    rows.sort(key=lambda r: (order[r["app"]], r["store"], r["country"] != "us", r["country"]))
    out = os.path.join(OUT_DIR, "store_ratings_trackers.csv")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} rows -> {out}")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    recs = load_ios() + load_gp()
    # words that occur at least 15 times in lower case anywhere in the corpus are ordinary words, not names
    low = {}
    for r in recs:
        for w in re.findall(r"[a-z]{3,}", r["text"] or ""):
            low[w] = low.get(w, 0) + 1
    common = frozenset(w for w, c in low.items() if c >= 15)
    order = {a["app"]: a["order"] for a in CFG["apps"]}
    n = 0
    counts = {}
    with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
        for r in sorted(recs, key=lambda r: (order[r["app"]], r["store"], r["country"] != "us", r["country"], r["date"] or ""), reverse=False):
            tags = r.pop("_tags")
            rec_tag = "recent" if "recent" in tags else ("recent_ext" if "recent_ext" in tags else None)
            r["sample"] = "+".join(t for t in (rec_tag, "helpful" if "helpful" in tags else None) if t)
            r["rid"] = content_rid(r["store"], r["app_id"], r["country"], r["date"], r["text"])
            # self-signatures are removed after the id is computed, so ids do not depend on this scrub
            r["text"] = scrub_signature(r["text"], common)
            r["title"] = scrub_signature(r["title"], common, dash_rule=False)
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
            n += 1
            k = (r["app"], r["store"], r["country"])
            counts[k] = counts.get(k, 0) + 1
    size = os.path.getsize(OUT)
    print(f"wrote {n} reviews -> {OUT} ({size/1e6:.2f} MB)")
    write_store_ratings()
    for k in sorted(counts, key=lambda k: (order[k[0]], k[1], k[2])):
        print(f"  {k[0]:45s} {k[1]:12s} {k[2]}  {counts[k]}")


if __name__ == "__main__":
    sys.exit(main())
