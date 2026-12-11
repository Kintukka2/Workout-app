#!/usr/bin/env python3
"""Build the mass-market review corpus from the cached store responses.

Input : raw pages cached by reviews_massmarket_01_fetch_ios.py and
        reviews_massmarket_02_fetch_gp.mjs (outside the repo).
Output: ../reviews/massmarket/reviews_massmarket.jsonl.gz   (one JSON object per review)
        ../reviews/massmarket/collection_log_massmarket.csv (what was fetched, when)

Corpus fields (brief): store, country, app, app_id, rating, date, version, title,
text, thumbs_up, developer_reply, reply_date.
Extra fields: app_key, publisher, role (core|extra), sample (newest|helpful|both),
vote_count (App Store only: number of helpfulness votes cast), rid (hash used to
de-duplicate and to trace quotes), helpful_rank (position in the store's
"most helpful" feed, 1 = top; null if the review came only from the newest feed).

No reviewer names, avatars, profile links or e-mail addresses are present: they were
removed at fetch time and e-mail addresses are blanked again here.
App Store reviews RSS does not carry developer responses, so developer_reply and
reply_date are always null for store == "app_store".
"""
import csv
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROSTER = os.path.join(HERE, "reviews_massmarket_roster.json")
RAW_DIR = os.environ.get(
    "RM_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_massmarket")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "massmarket"))
CORPUS = os.path.join(OUT_DIR, "reviews_massmarket.jsonl.gz")
COLLECTION_LOG = os.path.join(OUT_DIR, "collection_log_massmarket.csv")

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+")


# A reviewer who signs the review with a full name ("... - First Last", "Thanks, First L.") is blanked too.
SIGNOFF_RE = re.compile(
    r"(?P<lead>(?:^|[\s.!?,;)])(?:[-\u2013\u2014~]{1,2}\s*|(?:[Tt]hanks|[Tt]hank you|[Rr]egards|[Ss]incerely|[Cc]heers|[Bb]est|"
    r"[Rr]espectfully|[Ss]igned|[Yy]ours(?: truly)?)[,!.]?\s+))"
    r"(?P<name>[A-Z][a-z'\u2019-]+(?:\s+[A-Z]\.?|\s+[A-Z][a-z'\u2019-]+){1,2})\s*[.!]?\s*$")
NOT_NAME = set("""great app love this the best good very nice workout workouts fitness planet thank thanks you ever team amazing
awesome highly recommend recommended it so much home gym muscle booster better me just fit seven coach exercise day days health pro
premium free happy new year user customer member god bless stars star five one two three four a an and for my your not no yes ok
okay all apps work out works well done job guys keep up please fix update time money waste do buy scam total beware excellent
perfect easy simple fantastic wonderful to use life changer changing game results body mad muscles lazy leap women men girl boy
mom dad lady man woman senior old young weight loss lose lost pounds lbs abs six pack challenge plan plans program yoga pilates
chair wall tai chi walking steps diet meal meals review reviews rating support service subscription trial refund cancel today
tomorrow now soon always never again still more less big small strong fit healthy lifestyle journey goals goal progress""".split())


# single first name after an explicit closing formula ("... Many thanks <Name>", "Regards, <Name>")
SIGNOFF1_RE = re.compile(r"(?P<lead>(?:[Tt]hanks|[Tt]hank you|[Rr]egards|[Ss]incerely|[Cc]heers|[Rr]espectfully|[Ss]igned)[,!.]?\s+)"
                         r"(?P<name>[A-Z][a-z'\u2019-]{2,})\s*[.!]?\s*$")
NOT_NAME1 = set("""fitify leap lazyfit betterme justfit gymverse madmuscles vgfit perigee welltech apple google guys team developers
devs everyone all again much lot lots alot so very guys folks friends buddy mate dear sir madam ladies gentlemen creators creator
developer dev app god jesus lord seven planet fitness coach trainer trainers staff support""".split())


def blank_signoff(s):
    m = SIGNOFF_RE.search(s)
    if not m:
        m1 = SIGNOFF1_RE.search(s)
        if m1 and m1.group("name").lower() not in NOT_NAME and m1.group("name").lower() not in NOT_NAME1:
            return s[:m1.start("name")] + "[name]" + s[m1.end("name"):], 1
        return s, 0
    toks = [t.strip(".").lower() for t in m.group("name").split()]
    if any(t in NOT_NAME for t in toks):
        return s, 0
    return s[:m.start("name")] + "[name]" + s[m.end("name"):], 1


# sign-offs that are not at the very end ("sincerely <Name> from ...", "- <First> <Last> (..."), another reviewer's
# handle quoted in the text ("<CamelCaseHandle> said the same thing") and @handles
SIGNOFF_MID_RE = re.compile(
    r"((?:[Ss]incerely|[Rr]egards|[Ss]igned|[Yy]ours(?: truly)?)[,!.]?\s+)([A-Z][a-z'\u2019-]+(?:\s+[A-Z][a-z'\u2019-]+){0,2})(?=\s+(?:from\b|\())"
    r"|([-\u2013\u2014~]\s*)([A-Z][a-z'\u2019-]+\s+[A-Z][a-z'\u2019-]+)(?=\s*\()")
HANDLE_RE = re.compile(r"\b((?:[A-Z][a-z]+){2,4}\d*|[A-Za-z]+\d+[A-Za-z0-9]*)(?=\s+(?:said|says|wrote|mentioned|commented|posted)\b)")
AT_HANDLE_RE = re.compile(r"(?<![\w.])@[A-Za-z0-9_]{3,}")
BRANDS = set("""betterme justfit lazyfit madmuscles fitcoach musclebooster youtube chatgpt myfitnesspal fiton paypal tiktok iphone
ipad whatsapp appstore playstore googleplay stronglifts fitnotes healthkit walkfit jefit gymverse planetfitness applewatch
applehealth googlefit weightwatchers loseit instagram facebook""".split())


def blank_inline_names(s):
    n = 0

    def mid(m):
        nonlocal n
        n += 1
        return (m.group(1) or m.group(3)) + "[name]"

    def handle(m):
        nonlocal n
        if m.group(1).lower() in BRANDS:
            return m.group(1)
        n += 1
        return "[name]"

    s = SIGNOFF_MID_RE.sub(mid, s)
    s = HANDLE_RE.sub(handle, s)
    s, k = AT_HANDLE_RE.subn("[name]", s)
    return s, n + k


SELF_INTRO_RE = re.compile(r"(\b[Mm]y name(?: is|'s| -|:)\s+)([A-Z][a-z'\u2019-]+(?:\s+[A-Z][a-z'\u2019.-]+){0,2})")
N_SIGNOFF = [0]


def clean(s, review_text=False):
    if s is None:
        return None
    s = str(s).replace("\r\n", "\n").replace("\r", "\n").strip()
    s = EMAIL_RE.sub("[email]", s)
    if review_text:
        s, n = blank_signoff(s)
        N_SIGNOFF[0] += n
        s, n = SELF_INTRO_RE.subn(lambda m: m.group(1) + "[name]", s)     # "my name is First Last"
        N_SIGNOFF[0] += n
        s, n = blank_inline_names(s)
        N_SIGNOFF[0] += n
    return s or None


# Last safety net for developer replies: a capitalised word straight after a greeting word that the fetch-time
# scrubbing did not catch ("Hi <Name> thank you ...", nickname differing from the display name).
REPLY_GREETING_RE = re.compile(r"^(\s*(?:Hi|Hello|Hey|Dear|Hiya)[ ,]+)([A-Z][\w'\u2019-]+)")
REPLY_NOT_NAME = set("""thank thanks it we there team friend user sir madam customer valued all everyone guest member folks buddy
mate dear again and sorry fitify fitness planet betterme justfit seven our your this that the so glad happy great good""".split())


# ... and a handle used as a vocative between a comma and the end of a clause (", <Handle>." / ", <Handle>,"),
# whatever its capitalisation.  Ordinary words and product names are left alone.
REPLY_VOCATIVE_RE = re.compile(r"(?<=, )([A-Z][A-Za-z0-9_'\u2019-]{2,})(?=[.!,](?:\s|$))")
VOCATIVE_OK = set("""google play apple android ios team support sir madam friend there user customer betterme justfit madmuscles
fitcoach gymverse fitify seven perigee leap welltech vgfit planet fitness premium pro please thanks thank sorry however
unfortunately also yes no ok okay well so and but etc regards sincerely cheers best lazyfit paypal samsung huawei xiaomi
youtube facebook instagram tiktok spotify fitbit garmin strava whatsapp email gmail monday tuesday wednesday thursday friday
saturday sunday january february march april may june july august september october november december english spanish
settings subscriptions subscription account payments profile menu home workout workouts plan plans musclebooster
yogago walkfit omo fasteasy enerjoy fitness22 gymverse amo harna unimeal""".split())


# A display name that is only part of the name used in the greeting leaves a remnant ("Hi [name]xyz Surname, ...").
REPLY_REMNANT_RE = re.compile(r"^(\s*(?:Hi|Hello|Hey|Dear|Hiya|Hola)[ ,]+)(?:[A-Z][^\s,!.:\[]*\s+)?\[name\][^\s,!.:]*"
                              r"(?:\s+[A-Z][^\s,!.:]*){0,2}(?=\s*[,!.:])")


SENTENCE_STARTERS = REPLY_NOT_NAME | set("""making the we your please it this i our you as if for unfortunately however could can
to in on at a an sorry hello hi apologies regarding just that there while when with after before once also kindly rest each all
any no yes thanks thank im i'm we're we’re were what how why who which let us may will would should they these those my here
since because although though still now today yesterday recently currently based per upon from by of or not""".split())


def clean_reply(s):
    s = clean(s)
    if not s:
        return s
    s = REPLY_REMNANT_RE.sub(lambda m: m.group(1) + "[name]", s)
    head, tail = s[:80], s[80:]
    head = re.sub(r"\[name\][A-Za-z'\u2019-]+", "[name]", head)                      # letters glued to the blank
    head = re.sub(r"\[name\](\s+)([A-Z][a-z'\u2019-]+)",                             # "[name] Surname"
                  lambda m: m.group(0) if m.group(2).lower() in SENTENCE_STARTERS else "[name]", head)
    s = head + tail
    m = REPLY_GREETING_RE.match(s)
    if m and m.group(2).lower() not in REPLY_NOT_NAME:
        s = m.group(1) + "[name]" + s[m.end():]
    s = REPLY_VOCATIVE_RE.sub(lambda m: m.group(1) if (m.group(1).lower() in VOCATIVE_OK or m.group(1).lower() in REPLY_NOT_NAME) else "[name]", s)
    return s


def sync_cache_with_corpus():
    """Write the blanked titles / texts of the corpus back into the cached pages, so that the cache holds no more
    personal data than the corpus (idempotent; run after main())."""
    corpus = {}
    with gzip.open(CORPUS, "rt", encoding="utf-8") as fh:
        for l in fh:
            r = json.loads(l)
            corpus[(r["store"], r["country"], r["app_id"], r["rid"])] = r
    n = 0
    for p in glob.glob(os.path.join(RAW_DIR, "ios", "*", "*", "*.json.gz")):
        with gzip.open(p, "rt", encoding="utf-8") as fh:
            d = json.load(fh)
        cc, app_id = d["_meta"]["country"], d["_meta"]["app_id"]
        changed = False
        for e in d["entries"]:
            rid_src = label(e, "id") or json.dumps(e, sort_keys=True)
            rid = hashlib.sha1(f"ios:{rid_src}".encode()).hexdigest()[:16]
            r = corpus.get(("app_store", cc, app_id, rid))
            if not r:
                continue
            for k, f in (("title", "title"), ("content", "text")):
                if isinstance(e.get(k), dict) and r[f] is not None and e[k].get("label") != r[f] and "[name]" in r[f]:
                    e[k]["label"] = r[f]
                    changed = True
        if changed:
            with gzip.open(p + ".tmp", "wt", encoding="utf-8") as fh:
                json.dump(d, fh, ensure_ascii=False)
            os.replace(p + ".tmp", p)
            n += 1
    for p in glob.glob(os.path.join(RAW_DIR, "gp", "*", "*.json")):
        d = json.load(open(p, encoding="utf-8"))
        app_id = d["_meta"]["app_id"]
        changed = False
        for x in d["reviews"]:
            r = corpus.get(("google_play", "us", app_id, x["rid"]))
            if r and r["text"] is not None and x.get("text") != r["text"] and "[name]" in r["text"]:
                x["text"] = r["text"]
                changed = True
        if changed:
            with open(p + ".tmp", "w", encoding="utf-8") as fh:
                json.dump(d, fh)
            os.replace(p + ".tmp", p)
            n += 1
    print("sync_cache_with_corpus: rewrote", n, "cached pages")


def sanitize_gp_cache():
    """Apply clean_reply() to the cached Google Play pages (idempotent)."""
    n = 0
    for p in glob.glob(os.path.join(RAW_DIR, "gp", "*", "*.json")):
        d = json.load(open(p, encoding="utf-8"))
        changed = False
        for r in d["reviews"]:
            if r.get("replyText"):
                new = clean_reply(r["replyText"])
                if new != r["replyText"]:
                    r["replyText"] = new
                    changed = True
        if changed:
            with open(p + ".tmp", "w", encoding="utf-8") as fh:
                json.dump(d, fh)
            os.replace(p + ".tmp", p)
            n += 1
    print("sanitize_gp_cache: rewrote", n, "cached pages")


def iso_utc(s):
    """Any ISO-8601 timestamp -> 'YYYY-MM-DDTHH:MM:SSZ' in UTC."""
    if not s:
        return None
    d = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def label(e, k):
    v = e.get(k)
    return v.get("label") if isinstance(v, dict) else None


def to_int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def main():
    roster = json.load(open(ROSTER, encoding="utf-8"))["apps"]
    os.makedirs(OUT_DIR, exist_ok=True)
    records = {}          # key -> record
    log_rows = []

    # ---------------- App Store ----------------
    for a in roster:
        if not a.get("ios_id"):
            continue
        for cc_dir in sorted(glob.glob(os.path.join(RAW_DIR, "ios", "*", a["ios_id"]))):
            cc = os.path.basename(os.path.dirname(cc_dir))
            for sort in ("mostrecent", "mosthelpful"):
                pages = sorted(glob.glob(os.path.join(cc_dir, f"{sort}_p*.json.gz")))
                n_pages = n_rev = 0
                t_first = t_last = None
                for p in pages:
                    with gzip.open(p, "rt", encoding="utf-8") as fh:
                        d = json.load(fh)
                    ft = d["_meta"]["fetched_utc"]
                    t_first = min(t_first or ft, ft)
                    t_last = max(t_last or ft, ft)
                    if d["entries"]:
                        n_pages += 1
                    for e in d["entries"]:
                        rid_src = label(e, "id") or json.dumps(e, sort_keys=True)
                        rid = hashlib.sha1(f"ios:{rid_src}".encode()).hexdigest()[:16]
                        key = ("app_store", cc, a["ios_id"], rid)
                        sample = "newest" if sort == "mostrecent" else "helpful"
                        n_rev += 1
                        rank = n_rev if sort == "mosthelpful" else None
                        if key in records:
                            if records[key]["sample"] != sample:
                                records[key]["sample"] = "both"
                            if rank and not records[key]["helpful_rank"]:
                                records[key]["helpful_rank"] = rank
                            continue
                        records[key] = {
                            "store": "app_store", "country": cc, "app": a["app"], "app_id": a["ios_id"],
                            "rating": to_int(label(e, "im:rating")),
                            "date": iso_utc(label(e, "updated")),
                            "version": clean(label(e, "im:version")),
                            "title": clean(label(e, "title"), True),
                            "text": clean(label(e, "content"), True),
                            "thumbs_up": to_int(label(e, "im:voteSum")),
                            "developer_reply": None, "reply_date": None,
                            "app_key": a["key"], "publisher": a["publisher"], "role": a["role"],
                            "sample": sample, "vote_count": to_int(label(e, "im:voteCount")), "rid": rid,
                            "helpful_rank": rank,
                        }
                if pages:
                    log_rows.append({"store": "app_store", "country": cc, "app_key": a["key"], "app": a["app"],
                                     "app_id": a["ios_id"], "sort": sort, "pages_with_reviews": n_pages,
                                     "reviews_returned": n_rev, "fetched_utc_first": t_first, "fetched_utc_last": t_last})

    # ---------------- Google Play ----------------
    for a in roster:
        if not a.get("gp_id"):
            continue
        for sort in ("newest", "helpful"):
            pages = sorted(glob.glob(os.path.join(RAW_DIR, "gp", a["gp_id"], f"{sort}_p*.json")))
            n_pages = n_rev = 0
            t_first = t_last = None
            for p in pages:
                d = json.load(open(p, encoding="utf-8"))
                ft = d["_meta"]["fetched_utc"]
                t_first = min(t_first or ft, ft)
                t_last = max(t_last or ft, ft)
                if d["reviews"]:
                    n_pages += 1
                for r in d["reviews"]:
                    key = ("google_play", "us", a["gp_id"], r["rid"])
                    n_rev += 1
                    rank = n_rev if sort == "helpful" else None
                    if key in records:
                        if records[key]["sample"] != sort:
                            records[key]["sample"] = "both"
                        if rank and not records[key]["helpful_rank"]:
                            records[key]["helpful_rank"] = rank
                        continue
                    records[key] = {
                        "store": "google_play", "country": "us", "app": a["app"], "app_id": a["gp_id"],
                        "rating": to_int(r.get("score")),
                        "date": iso_utc(r.get("date")),
                        "version": clean(r.get("version")),
                        "title": clean(r.get("title"), True),
                        "text": clean(r.get("text"), True),
                        "thumbs_up": to_int(r.get("thumbsUp")),
                        "developer_reply": clean_reply(r.get("replyText")),
                        "reply_date": iso_utc(r.get("replyDate")),
                        "app_key": a["key"], "publisher": a["publisher"], "role": a["role"],
                        "sample": sort, "vote_count": None, "rid": r["rid"],
                        "helpful_rank": rank,
                    }
            if pages:
                log_rows.append({"store": "google_play", "country": "us", "app_key": a["key"], "app": a["app"],
                                 "app_id": a["gp_id"], "sort": sort, "pages_with_reviews": n_pages,
                                 "reviews_returned": n_rev, "fetched_utc_first": t_first, "fetched_utc_last": t_last})

    # ---------------- titles that are the reviewer's own name ----------------
    # App Store reviewers sometimes type their name or handle into the title field ("Mr First Last", a first
    # name, a user handle).  A short title is blanked when it starts with an honorific or contains a word that
    # (almost) never occurs in the review bodies of the whole corpus, i.e. is not ordinary review vocabulary.
    vocab = {}
    for r in records.values():
        for w in re.findall(r"[^\W\d_]+", (r["text"] or "").lower()):
            vocab[w] = vocab.get(w, 0) + 1
    honorific = re.compile(r"^\s*(?:Mr|Mrs|Ms|Miss|Dr|Sir)\b\.?\s+[A-Z]")
    n_title = 0
    for r in records.values():
        t = r["title"]
        if not t or t == "[name]":
            continue
        toks = re.findall(r"[^\W\d_]+", t)
        rare = [w for w in toks if vocab.get(w.lower(), 0) < 3]
        handle = bool(re.fullmatch(r"\s*[A-Za-z]+\d+[A-Za-z0-9]*\s*", t))        # e.g. a user handle with digits
        if honorific.match(t) or handle or (len(toks) <= 3 and len(t) <= 30 and rare and not re.search(r"[!?.,:;]", t)):
            r["title"] = "[name]"
            n_title += 1
    print("titles blanked as probable names / handles:", n_title)

    order = {a["key"]: i for i, a in enumerate(roster)}
    recs = sorted(records.values(), key=lambda r: (order[r["app_key"]], r["store"], r["country"], r["date"] or ""),
                  reverse=False)
    tmp = CORPUS + ".tmp"
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as fh:
        for r in recs:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp, CORPUS)

    with open(COLLECTION_LOG, "w", newline="", encoding="utf-8") as fh:
        cols = ["store", "country", "app_key", "app", "app_id", "sort", "pages_with_reviews",
                "reviews_returned", "fetched_utc_first", "fetched_utc_last"]
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(log_rows)

    by = {}
    for r in recs:
        by[(r["store"], r["country"])] = by.get((r["store"], r["country"]), 0) + 1
    print("reviews in corpus:", len(recs))
    for k, v in sorted(by.items()):
        print("  ", k, v)
    print("corpus bytes:", os.path.getsize(CORPUS))
    leftovers = sum(1 for r in recs for f in ("title", "text", "developer_reply")
                    if r[f] and EMAIL_RE.search(r[f]))
    print("e-mail addresses left in text fields:", leftovers)
    print("full-name sign-offs / self-introductions blanked in review texts:", N_SIGNOFF[0])


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["--sanitize-gp-cache"]:
        sanitize_gp_cache()
    elif sys.argv[1:] == ["--sync-cache"]:
        sync_cache_with_corpus()
    else:
        main()
