#!/usr/bin/env python3
"""Build the review corpus for the AI-planner / human-coaching study from the page caches written by
reviews_ai_coaching_01_fetch_ios.py and reviews_ai_coaching_02_fetch_gp.mjs.

Output: ../reviews/ai_coaching/reviews_ai_coaching.jsonl.gz — one JSON object per unique review:
  store          "app_store" | "google_play"
  country        storefront (us / gb / au); Google Play: country us, lang en
  app, app_id    short app name used in the study, store id
  rating         1-5
  date           review date, ISO 8601 UTC (Google Play: date of the latest edit of the review)
  version        app version the review was written on ("" when the store gives none)
  title          review title (App Store only; "" on Google Play)
  text           review body
  thumbs_up      Google Play: thumbs-up count.  App Store: helpful votes = (voteCount + voteSum) / 2
  developer_reply, reply_date   Google Play only (the App Store RSS feed does not carry developer responses)
  feeds          which sort order(s) returned the review: "recent", "helpful" or "recent+helpful"
  vote_count     App Store only: total votes on the review (helpful + not helpful)
  group          analyst grouping of the app (ai_planner / human_coaching / content_classes)
  review_key     12-character hash, used only for de-duplication (cannot be mapped back to a reviewer)

No reviewer name, avatar, profile link or review permalink is stored.  E-mail addresses are replaced
by "[email]"; names after a greeting or in a sign-off of developer replies, and a trailing "- Name"
signature in review text, are replaced by "[name]"; review titles that consist only of a personal name or handle
are replaced by "[name]" (best effort).
"""
import collections
import datetime as dt
import glob
import gzip
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW_DIR = os.environ.get(
    "REVIEWS_AI_RAW_DIR", "/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_ai_coaching")
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "reviews", "ai_coaching"))
OUT = os.path.join(OUT_DIR, "reviews_ai_coaching.jsonl.gz")

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# words that may follow a greeting or thanks in a developer reply without being a person's name
NOT_A_NAME = {
    "thank", "thanks", "we", "we're", "we’re", "we've", "we’ve", "there", "i'm", "i’m", "i", "the", "athlete",
    "it's", "it’s", "despite", "no", "am", "freeletics", "fitbod", "planfit", "bodbot", "zing", "gravl", "gymstreak",
    "caliber", "future", "aaptiv", "arise", "juggernaut", "juggernautai", "muscle", "monster", "myfitcoach",
    "fitnessai", "trainwell", "copilot", "android", "google", "play", "apple", "ai", "coach", "premium", "pro",
    "team", "friend", "user", "sir", "madam", "champ", "hunter", "warrior", "legend", "everyone", "all", "again",
    "you", "your", "our", "this", "that", "so", "for", "and", "sorry", "please", "unfortunately", "glad", "happy",
    "great", "good", "wow", "awesome", "appreciate", "hope", "if", "as", "at", "to", "in", "on", "with", "just",
    "name", "dr", "customer", "valued", "member", "fitness", "gym", "workout", "support", "smith",
}
GREET_RE = re.compile(
    r"\b(Hi|Hello|Hey|Dear|Hiya|Howdy|Greetings)(,)?(\s+)((?:Mr|Mrs|Ms|Dr)\.?\s+)?([A-Z][\w'’\-]*)(?=[\s,!.:;]|$)")
THANKS_RE = re.compile(
    r"\b(Thanks|Thank you|Thank You|Sorry to hear that|Sorry to hear this|Sorry about that|Cheers)(,)?(\s+)()([A-Z][a-z'’\-]+)(?=[\s]*[,!.])")
VOCATIVE_END_RE = re.compile(r"\b(review|feedback|words|rating|stars|support|experience|message|comment),?\s+([A-Z][a-z]{2,})(?=[!.,])")
SIGNOFF_RE = re.compile(
    r"\b(Best|Regards|Best regards|Kind regards|Warm regards|Sincerely|Cheers|Warmly|Yours)([,!]?\s*[-–—]?\s*)([A-Z][a-z]{2,})(?=\s*(?:$|\(|from\b|at\b|,|\||[-–—]))")


# a trailing "- Firstname" / "~ Firstname L." signature at the very end of a review or reply
SIG_END_RE = re.compile(r"(\n|\s)([-–—~]\s?)([A-Z][a-z]+)((?: [A-Z]\.?| [A-Z][a-z]+)?)\s*$")
NOT_A_SIGNATURE = NOT_A_NAME | {"great", "love", "recommended", "awesome", "excellent", "perfect", "amazing", "cheers", "done",
                                "update", "edit", "pros", "cons", "yes", "nope", "period", "enough", "said", "fixed", "resolved"}


def scrub_signature(s):
    if not s:
        return s
    m = SIG_END_RE.search(s)
    if m and m.group(3).lower() not in NOT_A_SIGNATURE:
        return s[:m.start()] + m.group(1) + m.group(2) + "[name]"
    return s


# Review titles that consist only of a personal name or handle (reviewers sometimes type their own name as the
# title).  They were identified on 2026-12-11 with a name heuristic plus manual review; only SHA-1 prefixes of the
# lower-cased titles are kept here so that the names themselves appear in no file.  Matching titles become "[name]".
NAME_TITLE_HASHES = {
    "088e16a10192", "08a34801d8d6", "0aa1c221ca98", "0e2c8e8cfb1a", "13cabdc1da58", "1a6ca6fd77ba",
    "1ae622480450", "1bfba4a54814", "1ea5bdebcf17", "1ee2afc7ad37", "1fa2ef4755a9", "23a0b5e4fb6c",
    "2659ef224e2a", "26727a2669ca", "28a1ed606312", "28c94a18e26a", "28d9e899a284", "29314525bc35",
    "2b4a0a43888b", "2d00481764d2", "32575260c515", "37e7a4be2741", "39722801a099", "39caf24e9de3",
    "3d0f3b9ddcac", "3d143a4c3d77", "3fb1f95a1aa6", "3fe108b362b7", "407a59febe7d", "410fec888f9f",
    "44f878afe53e", "497910925f83", "4ea0184b9df1", "5084bad268d1", "511ba3e5aa5a", "52915a473152",
    "5a7a6a189b47", "5b285bd8f096", "5b5824e4d4aa", "5c995bbb81b0", "5cc68ab1744d", "5ee0edb9e222",
    "615923d86676", "6279d2272b32", "6307a7b07897", "68b4b0984a68", "68c46a606457", "6d15310eaec4",
    "729889b301f7", "72fde2dcd528", "760e7dab2836", "76df8ac0591f", "7e49f68a7915", "86a8c2da8527",
    "8964af7e7645", "8d32267b6b48", "8df061f52855", "8fd372806fca", "95bb9e298e9c", "96835dd8bfa7",
    "98a93942a1b2", "99996b911567", "9dc7226a8706", "9fd8de5fc2a7", "a17fed27eaa8", "a4e625ecc14b",
    "a6312121e15c", "a9d86aabb41b", "aa743a0aaec8", "aa8fd915cc4e", "af13032d9d9a", "b2ffdbeb87e8",
    "b42a6d93d796", "b4dc5464cbde", "b5f3644f206a", "b988ea53373e", "bb2cd606ee74", "bd1793790bb7",
    "befa1a4282e6", "c028c213ed5e", "c1573d36e1e8", "c7b99c7f039f", "c7d97d59578e", "ca7eacdb6a1b",
    "cb654ac8f36f", "cd45fae3155c", "cd53d99625b1", "cecc5445b718", "d7006429ba2e", "dd378c4ca75f",
    "dfa80fe18cd2", "e1c76ae3dd65", "e3579b1e47f2", "ee699dae5836", "f0965ce61e2f", "f1b5a91d4d6a",
    "f27183276cbd", "f68d8137ff4d", "f6ad5d90d331", "f9f039034290", "fe13bce5bf3f", "ff048afefa28",
}


def scrub_title(t):
    key = hashlib.sha1(re.sub(r"\s+", " ", (t or "").strip().lower()).encode("utf-8")).hexdigest()[:12]
    return "[name]" if key in NAME_TITLE_HASHES else t


def scrub_emails(s):
    return EMAIL_RE.sub("[email]", s) if s else s


def scrub_reply(s):
    """Second-pass removal of reviewer / agent first names from developer replies (best effort)."""
    if not s:
        return s

    def greet(m):
        return m.group(0) if m.group(5).lower() in NOT_A_NAME else f"{m.group(1)}{m.group(2) or ''}{m.group(3)}[name]"

    def voc(m):
        return m.group(0) if m.group(2).lower() in NOT_A_NAME else f"{m.group(1)} [name]"

    def sign(m):
        return m.group(0) if m.group(3).lower() in NOT_A_NAME else f"{m.group(1)}{m.group(2)}[name]"

    s = GREET_RE.sub(greet, s)
    s = THANKS_RE.sub(greet, s)
    s = VOCATIVE_END_RE.sub(voc, s)
    s = SIGNOFF_RE.sub(sign, s)
    return scrub_signature(scrub_emails(s))


def to_utc(s):
    """ISO timestamp with offset or 'Z' -> 'YYYY-MM-DDTHH:MM:SSZ' (UTC)."""
    if not s:
        return ""
    s = s.strip().replace("Z", "+00:00")
    try:
        d = dt.datetime.fromisoformat(s)
    except ValueError:
        return ""
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def lab(e, k, default=""):
    v = e.get(k)
    if isinstance(v, dict):
        return v.get("label", default)
    return default if v is None else v


def clean(s):
    return (s or "").replace("\r\n", "\n").replace("\r", "\n").strip()


def main():
    cfg = json.load(open(os.path.join(HERE, "reviews_ai_coaching_apps.json"), encoding="utf-8"))
    by_ios = {a["ios_id"]: a for a in cfg["apps"] if a.get("ios_id")}
    by_gp = {a["gp_id"]: a for a in cfg["apps"] if a.get("gp_id")}
    rows = collections.OrderedDict()

    # ---------------- App Store ----------------
    for f in sorted(glob.glob(os.path.join(RAW_DIR, "ios", "*.json.gz"))):
        with gzip.open(f, "rt", encoding="utf-8") as fh:
            page = json.load(fh)
        m = page["_meta"]
        a = by_ios[m["app_id"]]
        feed = "recent" if m["sort"] == "mostrecent" else "helpful"
        for e in page["entries"]:
            rid = lab(e, "id")
            key = hashlib.sha1(f"ios:{m['country']}:{rid}".encode()).hexdigest()[:12]
            if key in rows:
                rows[key]["_feeds"].add(feed)
                continue
            try:
                vote_sum = int(lab(e, "im:voteSum", "0") or 0)
                vote_count = int(lab(e, "im:voteCount", "0") or 0)
            except ValueError:
                vote_sum = vote_count = 0
            rows[key] = {
                "store": "app_store", "country": m["country"], "app": a["app"], "app_id": a["ios_id"],
                "rating": int(lab(e, "im:rating", "0") or 0), "date": to_utc(lab(e, "updated")),
                "version": lab(e, "im:version"), "title": scrub_title(scrub_emails(clean(lab(e, "title")))),
                "text": scrub_signature(scrub_emails(clean(lab(e, "content")))),
                "thumbs_up": max(0, (vote_count + vote_sum) // 2), "developer_reply": None, "reply_date": None,
                "_feeds": {feed}, "vote_count": vote_count, "group": a["group"], "review_key": key,
                "_prio": a["priority"],
            }

    # ---------------- Google Play ----------------
    for f in sorted(glob.glob(os.path.join(RAW_DIR, "gp", "*.json"))):
        with open(f, encoding="utf-8") as fh:
            page = json.load(fh)
        m = page["_meta"]
        a = by_gp[m["app_id"]]
        feed = "recent" if m["sort"] == "NEWEST" else "helpful"
        for r in page["reviews"]:
            key = hashlib.sha1(f"gp:{r['rid']}".encode()).hexdigest()[:12]
            if key in rows:
                rows[key]["_feeds"].add(feed)
                continue
            reply = scrub_reply(clean(r.get("replyText"))) or None
            rows[key] = {
                "store": "google_play", "country": "us", "app": a["app"], "app_id": a["gp_id"],
                "rating": int(r.get("score") or 0), "date": to_utc(r.get("date")),
                "version": r.get("version") or "", "title": "", "text": scrub_signature(scrub_emails(clean(r.get("text")))),
                "thumbs_up": int(r.get("thumbsUp") or 0), "developer_reply": reply,
                "reply_date": to_utc(r.get("replyDate")) if reply else None,
                "_feeds": {feed}, "vote_count": None, "group": a["group"], "review_key": key,
                "_prio": a["priority"],
            }

    out = sorted(rows.values(), key=lambda r: (r["_prio"], r["store"], r["country"] != "us", r["country"], r["date"]),
                 reverse=False)
    # newest first inside each app / store / country block
    out.sort(key=lambda r: r["date"], reverse=True)
    out.sort(key=lambda r: (r["_prio"], r["store"], r["country"] != "us", r["country"]))
    os.makedirs(OUT_DIR, exist_ok=True)
    tmp = OUT + ".tmp"
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as fh:
        for r in out:
            r = dict(r)
            feeds = r.pop("_feeds")
            r.pop("_prio")
            r["feeds"] = "+".join(x for x in ("recent", "helpful") if x in feeds)
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp, OUT)

    cnt = collections.Counter((r["app"], r["store"], r["country"]) for r in out)
    print(f"wrote {len(out)} unique reviews -> {OUT} ({os.path.getsize(OUT) / 1e6:.2f} MB)")
    for k, v in cnt.items():
        print(f"  {k[0]:<16} {k[1]:<12} {k[2]}  {v}")
    bad = sum(1 for r in out if not r["date"] or not (1 <= r["rating"] <= 5))
    print("rows without date or rating:", bad)


if __name__ == "__main__":
    sys.exit(main())
