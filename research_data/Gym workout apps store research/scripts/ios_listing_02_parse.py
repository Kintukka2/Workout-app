#!/usr/bin/env python3
"""Step 2 of the iOS listing teardown (data as of 11 December 2026).

Parses the JSON embedded in every cached App Store listing page
(<script id="serialized-server-data">) and writes clean datasets to
../ios_listing/ :

  ios_listing_teardown.csv        one row per app and country (all page facts)
  ios_iap_prices.csv              app, country, IAP name, price, currency, period
  ios_promoted_iap.csv            promoted in-app purchases (with Apple's offer text)
  ios_version_history.csv         app, version, date, release-note text, theme flags
  ios_privacy_labels.csv          app, privacy type, data category (+ purposes, data types)
  ios_privacy_labels_detail.csv   app, privacy type, purpose, category, data type
  ios_similar_apps.csv            "You Might Also Like" edges shown on the page
  ios_app_events.csv              in-app events shown on the page
  ios_listing_text_corpus.jsonl.gz  title / subtitle / description per app and country

Everything comes from the listing page itself; nothing is estimated here except
the billing period of an in-app purchase, which the page does not expose and
which is inferred. Column period_basis says how:
  iap_name               a period word in the product name ("Pro Yearly")
  apple_offer_text       Apple's offer line on a promoted product
                         ("Free for 1 week, then $59.99/year after trial.")
  description_price      the description ties that exact price to a period
  pricing_matrix_note04  exact match to a price verified by the pricing job
                         (../pricing/pricing_matrix.csv)
  us_same_name           AU / GB product whose name has one period in the US list
  not_inferable          none of the above (inferred_period = unknown)

Two traps handled here: the developer's subtitle is the lockup field
"developerTagline" (the "subtitle" slot falls back to the category name when an
app has no subtitle), and the page shows the average rating rounded to one
decimal (rating_avg_from_histogram is recomputed from the star counts).

Privacy: e-mail addresses and @handles inside descriptions, release notes and
event texts are replaced by "[email]" / "[handle]" before anything is written.
"""
import csv
import datetime as dt
import gzip
import json
import os
import re
import sys
from collections import Counter, defaultdict

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.normpath(os.path.join(SCRIPTS_DIR, ".."))
OUT_DIR = os.path.join(DATA_DIR, "ios_listing")
RAW_DIR = os.environ.get(
    "IOS_LISTING_RAW_DIR",
    "/tmp/claude-0/s/464126820108/scratchpad/raw/ios_listing")
PAGES_DIR = os.path.join(RAW_DIR, "pages")
FETCH_LOG = os.path.join(RAW_DIR, "fetch_log.jsonl")
AS_OF = dt.date(2026, 12, 11)
CURRENCY = {"us": "USD", "au": "AUD", "gb": "GBP"}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
JSON_RE = re.compile(
    r'<script type="application/json" id="serialized-server-data">(.*?)</script>',
    re.S)
EMOJI_RE = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F000-\U0001F2FF"
    "\U00002B00-\U00002BFF\U0001F900-\U0001F9FF]")
BULLET_RE = re.compile(
    r"^\s*(?:[•\-\*◆◇✓✔●○▶►‣–—·▪■□✦★☆➤→»✅➜⁃]|\d{1,2}[.)]\s|"
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF])")


HANDLE_RE = re.compile(r"(?<![\w@])@[A-Za-z0-9_][A-Za-z0-9_.]{1,}")


def redact(text):
    """Replace e-mail addresses and @handles (no contact details in the datasets)."""
    if not text:
        return text
    return HANDLE_RE.sub("[handle]", EMAIL_RE.sub("[email]", text))


def clean(text):
    if text is None:
        return ""
    return str(text).replace(" ", " ").replace("‎", "").strip()


def load_page(aid, cc):
    path = os.path.join(PAGES_DIR, "%s_%s.html.gz" % (aid, cc))
    if not os.path.exists(path):
        return None, "not_fetched"
    raw = gzip.open(path, "rb").read().decode("utf-8", errors="replace")
    m = JSON_RE.search(raw)
    if not m:
        return None, "no_embedded_data"
    try:
        d = json.loads(m.group(1))
        return d["data"][0]["data"], "ok"
    except Exception as e:  # noqa
        return None, "json_error: %s" % str(e)[:60]


def shelf_items(sm, key):
    s = sm.get(key)
    if not s:
        return []
    return s.get("items") or []


def raw_text(item):
    try:
        return item["linkableText"]["styledText"]["rawText"]
    except Exception:
        return ""


def parse_price(text):
    """'$12.99' -> 12.99 ; 'A$1,234.00' -> 1234.0 ; 'Free' -> 0.0"""
    t = clean(text)
    if not t:
        return None
    if t.lower() == "free":
        return 0.0
    m = re.search(r"(\d[\d,]*\.?\d*)", t)
    if not m:
        return None
    try:
        return float(m.group(1).replace(",", ""))
    except ValueError:
        return None


def parse_date(text):
    """'Thu Dec 10 2026 19:09:24 GMT+0000 (Coordinated Universal Time)'"""
    t = clean(text)
    m = re.match(r"\w{3} (\w{3}) (\d{1,2}) (\d{4}) (\d\d):(\d\d):(\d\d)", t)
    if m:
        try:
            return dt.datetime.strptime(
                "%s %s %s %s:%s:%s" % m.groups(), "%b %d %Y %H:%M:%S")
        except ValueError:
            return None
    m = re.match(r"(\d{4})-(\d\d)-(\d\d)", t)
    if m:
        return dt.datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return None


# --------------------------------------------------------------------------
# Billing period inferred from the IAP name
# --------------------------------------------------------------------------
TRIAL_RE = re.compile(
    r"\(?\b(?:with\s+|incl(?:udes|\.)?\s+|\+\s*)?(?:a\s+)?\d+[\s\-]?(?:day|week|month)s?"
    r"(?:\s+free)?\s+(?:free\s+)?trial\b\)?|\bfree\s+trial\b|\btrial\b", re.I)
NUM = r"(?:\d+|one|two|three|four|five|six|twelve)"
PERIOD_RULES = [
    ("lifetime", re.compile(
        r"life[\s\-]?time|\bforever\b|one[\s\-]?time|\bpermanent|for life\b|"
        r"\bbuy once\b|\bonce\b|\bperpetual\b|vitalicio|vitalício|de por vida|lebenslang|"
        r"einmalig|à vie\b|a vita\b|永久|终身|終身", re.I)),
    ("multi_year", re.compile(
        r"\b(?:2|3|4|5|two|three|five)[\s\-]?(?:years?|yrs?)\b|\b(?:24|36|60)[\s\-]?months?\b", re.I)),
    ("annual", re.compile(
        r"\b(?:12|twelve)[\s\-]?(?:month(?:s|ly)?|mo|mos|mths?|monate?)\b|\b12m\b|\b52[\s\-]?weeks?\b|"
        r"\b365[\s\-]?days?\b|12 ?个月|包年|年度|年费|年卡", re.I)),
    ("semiannual", re.compile(
        r"\b(?:6|six)[\s\-]?(?:month(?:s|ly)?|mo|mos|mths?|monate?)\b|\b6m\b|semi[\s\-]?annual|"
        r"half[\s\-]?year|bi[\s\-]?annual|\b26[\s\-]?weeks?\b|semestral|semestriel|"
        r"semestrale|halbjährlich|半年|6 ?个月", re.I)),
    ("quarterly", re.compile(
        r"\b(?:3|three)[\s\-]?(?:month(?:s|ly)?|mo|mos|mths?|monate?)\b|\b3m\b|quarter|\b90[\s\-]?days?\b|"
        r"\b(?:12|13)[\s\-]?weeks?\b|trimestral|trimestriel|trimestrale|vierteljährlich|"
        r"quartal|包季|季度|3 ?个月", re.I)),
    ("other_multi_month", re.compile(
        r"\b(?:2|4|5|8|9|two|four|nine)[\s\-]?(?:month(?:s|ly)?|mo|mos|mths?|monate?)\b|"
        r"\b(?:4|6|8|16)[\s\-]?weeks?\b", re.I)),
    ("monthly", re.compile(
        r"\b(?:1|one)[\s\-]?(?:month|mo|mth|monat)\b|\b1m\b|\bmonth(?:ly)?\b|\b30[\s\-]?days?\b|"
        r"\bper month\b|/\s?mo\b|\bmensual\b|\bmensal\b|\bmonatlich\b|\bmonat\b|\bmensuel\b|"
        r"\bmensile\b|包月|1 ?个月|月度|每月", re.I)),
    ("annual", re.compile(
        r"\b(?:1|one)[\s\-]?(?:year|yr)\b|\b1y\b|\byear(?:ly)?\b|\bannual(?:ly)?\b|\bannum\b|"
        r"\banual\b|jährlich|\bjahres|\bjahr\b|\bannuel\b|\bannuale\b|/\s?yr\b", re.I)),
    ("biweekly", re.compile(r"\b(?:2|two)[\s\-]?weeks?\b|bi[\s\-]?weekly|fortnight", re.I)),
    ("weekly", re.compile(
        r"\b(?:1|one)[\s\-]?(?:week|wk)\b|\b1w\b|\bweek(?:ly)?\b|\b7[\s\-]?days?\b|"
        r"\bsemanal\b|wöchentlich|hebdomadaire|settimanale|包周|每周", re.I)),
    ("daily", re.compile(
        r"\bdaily (?:pass|subscription|membership|access|plan)\b|\bday pass\b|"
        r"\b(?:1|one)[\s\-]day (?:pass|access)\b", re.I)),
]
ONE_OFF_RE = re.compile(
    r"\btips?\b|\bdonat|\bcoffee\b|\bbeer\b|remove ads|no ads|ad[\s\-]?free|\bcoins?\b|"
    r"\bcredits?\b|\btokens?\b|\bgems?\b|\bpacks?\b|\bbundle\b|\bsupport(?:er)? the dev|"
    r"\bguides?\b|\bchallenges?\b|\bthemes?\b|form checks?|\bunlock\b|e-?book|币", re.I)


OFFER_WORDS_RE = re.compile(
    r"one[\s\-]?time (?:offer|deal|discount)|life[\s\-]?time (?:discount|offer|deal)|"
    r"limited[\s\-]?time(?: offer| deal)?", re.I)
SUB_WORDS_RE = re.compile(
    r"subscri|member|\baccess\b|premium|\bpro\b|\bplus\b|bill(?:ed|ing)|renew|\bpass\b", re.I)
PROGRAM_LEN_RE = re.compile(r"\b(\d+)[\s\-]?(week|day)s?\b", re.I)
PROGRAM_MONTHS_RE = re.compile(r"\b\d+[\s\-]?months?\b", re.I)
PROGRAM_WORDS_RE = re.compile(
    r"gain|loss|\bfat\b|\babs?\b|shred|bulk|challenge|guide|booty|glute|muscle|\btone|lean\b|"
    r"program|destroyer|six[\s\-]?pack", re.I)


def brand_of(title):
    """Brand part of a listing title: text before the first ':' / ' - ' / '|'."""
    t = clean(title)
    part = re.split(r"\s*[:|–—]\s*|\s+-\s+", t)[0].strip()
    return part if len(part) >= 3 else ""


def period_from_name(name, brand=""):
    """Billing period named in the IAP title ('' when the title names none).

    The app's own brand is removed first ('Daily Burn Basic' is not a daily
    plan), as are trial and offer phrases ('Yearly (One time Offer)' is annual).
    A title that only carries a programme length ('8 Week Shred Guide') is a
    one-off purchase, not a billing period."""
    n = clean(name)
    if not n:
        return ""
    if brand:
        n = re.sub(re.escape(brand), " ", n, flags=re.I)
    stripped = OFFER_WORDS_RE.sub(" ", TRIAL_RE.sub(" ", n))
    m = PROGRAM_LEN_RE.search(stripped)
    if m and not SUB_WORDS_RE.search(stripped):
        num, unit = int(m.group(1)), m.group(2).lower()
        if (unit == "week" and num >= 3 and num != 52) or (
                unit == "day" and num not in (1, 7, 30, 90, 365)):
            return "one_off"
    if (PROGRAM_MONTHS_RE.search(stripped) and PROGRAM_WORDS_RE.search(stripped)
            and not SUB_WORDS_RE.search(stripped)):
        return "one_off"          # 'Mass gainer 3 months' is a programme
    for label, rx in PERIOD_RULES:
        if rx.search(stripped):
            return label
    if ONE_OFF_RE.search(stripped):
        return "one_off"
    return ""


OFFER_PERIOD_RE = re.compile(
    r"(?:/|\bevery\b|\bper\b)\W{0,4}(\d+\s+)?(day|week|month|year)s?", re.I)


def period_from_offer_text(text):
    """Apple's own line, e.g. 'Free for 2 weeks, then $59.99/year after trial.'"""
    t = clean(text).replace("‍", "").replace("⁠", "")
    m = OFFER_PERIOD_RE.search(t)
    if not m:
        return ""
    n = int(m.group(1)) if m.group(1) else 1
    unit = m.group(2).lower()
    table = {("week", 1): "weekly", ("week", 2): "biweekly", ("month", 1): "monthly",
             ("month", 2): "other_multi_month", ("month", 3): "quarterly",
             ("month", 6): "semiannual", ("year", 1): "annual", ("day", 7): "weekly",
             ("month", 12): "annual", ("day", 1): "daily"}
    return table.get((unit, n), "other")


DESC_PRICE_RE = re.compile(r"(?:USD?[ ]?)?\$[ ]?(\d{1,4}(?:[.,]\d{2})?)")
_PW = [
    ("lifetime", r"life[\s\-]?time|forever|one[\s\-]?time"),
    ("semiannual", r"(?:6|six)[\s\-]?months?|semi[\s\-]?annual(?:ly)?|half[\s\-]year(?:ly)?"),
    ("quarterly", r"(?:3|three)[\s\-]?months?|quarter(?:ly)?"),
    ("annual", r"(?:12|twelve)[\s\-]?months?|(?:1|one)[\s\-]?year|year(?:ly)?|annual(?:ly)?|annum|yr"),
    ("monthly", r"(?:1|one)[\s\-]?month|month(?:ly)?|mo"),
    ("weekly", r"(?:1|one)[\s\-]?week|week(?:ly)?|wk"),
]
# "$9.99 per month", "$14.99/month", "$71.99/six-months", "$59.99 billed annually"
DESC_AFTER = [(lab, re.compile(
    r"^[ \t]*(?:usd)?[ \t]*(?:/|per|a|an|each|every|for|billed|paid|charged)?[ \t]*(?:usd)?[ \t]*(?:" + pat + r")\b",
    re.I)) for lab, pat in _PW]
# "Annual: $59.99", "Monthly subscription - $9.99", "1 year for $49.99"
DESC_BEFORE = [(lab, re.compile(
    r"\b(?:" + pat + r")\b\)?[ \t]*(?:auto[\s\-]?renew(?:ing|able)?[ \t]*)?"
    r"(?:subscription|plan|membership|access|pass|premium|pro|payment|purchase|fee)?\)?[ \t]*"
    r"(?:[:\-–—=]|for|at|is|of|costs?|price)?[ \t]*(?:only|just)?[ \t]*\(?(?:us|usd)?[ \t]*$", re.I))
    for lab, pat in _PW]
SUBLIKE_RE = re.compile(
    r"subscri|member|\baccess\b|premium|\bpro\b|\bplus\b|\+|bill(?:ed|ing)|renew|\bpass\b|"
    r"\bplan\b|unlimited|all[\s\-]?access|streaming|\belite\b|\bgold\b|\bvip\b|\bfull\b", re.I)


def description_price_periods(desc):
    """Map price -> set(periods) from explicit phrases in the description such as
    '$12.99/month' or 'Annual: $59.99'. Only a period word directly attached to
    the price counts."""
    out = defaultdict(set)
    if not desc:
        return out
    for m in DESC_PRICE_RE.finditer(desc):
        try:
            price = float(m.group(1).replace(",", "."))
        except ValueError:
            continue
        after = desc[m.end(): m.end() + 30]
        before = desc[max(0, m.start() - 45): m.start()]
        if "$" in before:
            # drop an earlier price and the period attached to it ("$14.99/month\n$99.99/year")
            before = before[before.rindex("$") + 1:]
            before = re.sub(r"^\d+(?:[.,]\d{2})?[ \t]*(?:usd)?[ \t]*(?:(?:/|per|a|each|every)[ \t]*[\w\-]+)?",
                            " ", before, flags=re.I)
        if "\n" in before:
            before = before[before.rindex("\n") + 1:]
        label = None
        for lab, rx in DESC_BEFORE:      # "Annual: $59.99"
            if rx.search(before):
                label = lab
                break
        if not label:
            for lab, rx in DESC_AFTER:   # "$59.99 per year"
                if rx.search(after):
                    label = lab
                    break
        if label:
            out[round(price, 2)].add(label)
    return out


# --------------------------------------------------------------------------
# Release-note themes
# --------------------------------------------------------------------------
THEMES = {
    "ai": re.compile(r"(?<![A-Za-z])A\.?I\.?(?![A-Za-z])|(?i:artificial intelligence|"
                     r"machine learning|chatgpt|\bgpt\b|\bllm\b|\bai[\s\-]powered)"),
    "apple_watch": re.compile(r"apple\s*watch|watch\s?os|\bwatch app\b|\bcomplications?\b|"
                              r"\b(?:your|the) watch\b|\bwatch (?:connectivity|sync|face)\b|\bwrist\b", re.I),
    "widgets": re.compile(r"\bwidgets?\b", re.I),
    "live_activities": re.compile(r"live activit(?:y|ies)|dynamic island", re.I),
    "healthkit": re.compile(r"health\s?kit|apple health|\bhealth app\b|health connect", re.I),
    "social": re.compile(r"\bsocial\b|\bfriends?\b|\bfollowers?\b|\bfollow friends\b|\bfeed\b|"
                         r"leaderboards?|\bcommunity\b|\bchallenges?\b|\bcomments?\b|"
                         r"\bshar(?:e|ing)\b|\bgroup (?:chat|workouts?|challenges?)\b", re.I),
    "programs": re.compile(r"\bprograms?\b|\bprogrammes?\b|\broutines?\b|\bplans?\b|\btemplates?\b", re.I),
    "bug_fixes": re.compile(r"bug|\bfix(?:es|ed|ing)?\b|stability|performance|"
                            r"minor improvements?|\bcrash", re.I),
    # extra themes (not in the brief, cheap to count)
    "new_os_design": re.compile(r"liquid glass|ios\s?2[67]\b|ipados\s?2[67]\b|watchos\s?(?:26|27)\b", re.I),
    "siri_shortcuts": re.compile(r"\bsiri\b|\bshortcuts?\b|app intents?", re.I),
    "export_import": re.compile(r"\bexport|\bimport|\bcsv\b", re.I),
    "sync_backup": re.compile(r"\bsync|\bbackup|\bicloud\b", re.I),
    "exercises_library": re.compile(r"new exercises?|exercise library|\bexercises?\b", re.I),
    "timer": re.compile(r"\btimers?\b", re.I),
    "nutrition": re.compile(r"\bnutrition|\bmeals?\b|\bmacros?\b|\bcalorie|\brecipes?\b|\bfood\b", re.I),
    "analytics_charts": re.compile(r"\bcharts?\b|\bgraphs?\b|\bstatistics\b|\bstats\b|\banalytics\b|\binsights?\b", re.I),
    "subscription_pricing": re.compile(r"\bsubscription|\bpremium\b|\bpro\b|\bpaywall|\bpricing\b|\bfree trial", re.I),
    "localization": re.compile(r"\blanguages?\b|\blocali[sz]|\btranslation", re.I),
    "ipad": re.compile(r"\bipad\b", re.I),
}
THEME_KEYS = list(THEMES.keys())
BOILER_SENT_RE = re.compile(
    r"(?i)\b(thanks?|thank you|as always|if you|if something|please|feedback|let us know|contact|"
    r"enjoy|we update|we regularly|always working|love|rate us|review|support|questions?|reach out|"
    r"stay tuned|happy|download and try|email|write to us|get in touch|tell us|hear from you|"
    r"keep (?:it|them) coming|team)\b")
GENERIC_VOCAB = set("""
bug bugs bugfix bugfixes fix fixes fixed fixing hotfix hotfixes improvement improvements improved improve
improving performance stability reliability speed optimization optimizations optimisation optimisations
optimized optimised enhancement enhancements enhanced update updates updated tweak tweaks polish polished
refinement refinements minor small smaller little general various several some more other many few usual
regular routine important critical overall under the hood behind scenes and to of for with a an in on this
that we we've have has made make making squashed crushed include includes including contain contains
release version app application user experience ux ui interface better faster smoother smooth stable
changes change new changelog what's whats is are it your you our all also as well plus been be now even
just maintenance housekeeping cleanup clean up issues issue errors error crash crashes crashing glitches
glitch problems problem known reported resolved resolve addressed address stuff things thing lots lot
again another round usual here there latest recent quick quality life feature features functionality
usability adjustments adjustment
""".split())


def note_is_generic(text):
    """True when a release note says nothing beyond 'bug fixes and improvements'.

    Greeting / contact sentences are dropped, then every remaining word must
    belong to a fixed vocabulary of generic maintenance words. An empty note
    counts as generic."""
    t = clean(text)
    t = re.sub(r"(?i)release notes for [\w.{}]+", " ", t)
    t = re.sub(r"(?i)\b(?:version|v)\s?[\d.]+\b|\[email\]|\[handle\]|https?://\S+", " ", t)
    parts = re.split(r"[\n.!?•*·:;]+|\s[-–—⁃]\s|^[-–—⁃]\s*", t)
    content = [p for p in parts if p and p.strip() and not BOILER_SENT_RE.search(p)]
    tokens = [w for p in content for w in re.findall(r"[a-z']+", p.lower().replace("’", "'"))]
    if not tokens:
        return True
    if len(tokens) > 40:
        return False
    return all(w in GENERIC_VOCAB for w in tokens)


# --------------------------------------------------------------------------
def describe_text(desc):
    d = desc or ""
    lines = [ln for ln in d.split("\n")]
    non_empty = [ln for ln in lines if ln.strip()]
    paragraphs = [p for p in re.split(r"\n\s*\n", d) if p.strip()]
    bullets = [ln for ln in non_empty if BULLET_RE.match(ln)]
    caps = [ln for ln in non_empty
            if len(ln.strip()) <= 60 and sum(c.isalpha() for c in ln) >= 3
            and ln.strip() == ln.strip().upper() and not BULLET_RE.match(ln)]
    colon_heads = [ln for ln in non_empty
                   if len(ln.strip()) <= 50 and ln.strip().endswith(":") and not BULLET_RE.match(ln)]
    first_para = paragraphs[0].strip() if paragraphs else ""
    first_line = non_empty[0].strip() if non_empty else ""
    low = d.lower()
    return {
        "desc_chars": len(d),
        "desc_words": len(re.findall(r"\S+", d)),
        "desc_lines": len(non_empty),
        "desc_paragraphs": len(paragraphs),
        "desc_bullet_lines": len(bullets),
        "desc_caps_heading_lines": len(caps),
        "desc_colon_heading_lines": len(colon_heads),
        "desc_emoji_count": len(EMOJI_RE.findall(d)),
        "desc_url_count": len(re.findall(r"https?://", d)),
        "desc_first_line_chars": len(first_line),
        "desc_first_paragraph_chars": len(first_para),
        "desc_first_line": redact(first_line)[:200],
        "desc_has_subscription_terms": int(bool(re.search(
            r"auto[\s\-]?renew|automatically renew|subscription (?:will|automatically)|"
            r"24[\s\-]hours? (?:before|prior)", low))),
        "desc_mentions_free_trial": int("free trial" in low or "trial period" in low),
        "desc_mentions_price": int(bool(re.search(r"[$£€]\s?\d", d))),
        "desc_mentions_apple_watch": int("apple watch" in low),
        "desc_mentions_health": int(bool(re.search(r"apple health|healthkit|health app", low))),
        "desc_mentions_ai": int(bool(THEMES["ai"].search(d))),
        "desc_mentions_award_or_press": int(bool(re.search(
            r"editor(?:'|’)?s[’']? choice|app of the (?:day|year)|featured (?:by|in|on)|"
            r"as seen (?:in|on)|apple design award|forbes|men(?:'|’)s health|new york times|"
            r"wall street journal|techcrunch|the verge|wired\b", low))),
        "desc_mentions_user_count": int(bool(re.search(
            r"\d[\d,.]*\s*(?:\+\s*)?(?:million|m\+?|k\+?)?\s*(?:users|members|athletes|lifters|people|downloads|"
            r"workouts (?:logged|completed|tracked))|millions of", low))),
        "desc_mentions_no_ads": int(bool(re.search(r"no ads|ad[\s\-]free|without ads", low))),
    }


def compat_map(annotation):
    """{'iPhone': 'Requires iOS 18.0 or later.', ...}"""
    out = {}
    for it in annotation.get("items", []):
        if it.get("$kind") != "linkableText":
            continue
        t = clean(raw_text(it))
        m = re.match(r"\*\*(.+?)\*\*\s*\n?(.*)", t, re.S)
        if m:
            out[clean(m.group(1))] = clean(m.group(2))
    return out


def min_os(text):
    m = re.search(r"(iOS|iPadOS|macOS|visionOS|watchOS|tvOS)\s*([\d.]+)", clean(text))
    return m.group(2) if m else ""


def parse_privacy(sm):
    """Returns (types_on_page, detail_rows) where detail rows are
    (type_id, type_title, purpose_id, purpose_title, cat_id, cat_title, data_type)."""
    page_types = []
    for it in shelf_items(sm, "privacyTypes"):
        page_types.append((it.get("identifier"), clean(it.get("title")),
                           [(c.get("identifier"), clean(c.get("title")))
                            for c in it.get("categories", [])]))
    detail = []
    try:
        shelves = sm["privacyHeader"]["seeAllAction"]["pageData"]["shelves"]
    except Exception:
        shelves = []
    for sh in shelves:
        if sh.get("contentType") != "privacyType":
            continue
        for it in sh.get("items", []):
            tid, tt = it.get("identifier"), clean(it.get("title"))
            got = False
            for pu in it.get("purposes", []):
                for c in pu.get("categories", []):
                    dts = c.get("dataTypes") or [""]
                    for dtp in dts:
                        detail.append((tid, tt, pu.get("identifier"), clean(pu.get("title")),
                                       c.get("identifier"), clean(c.get("title")), clean(dtp)))
                        got = True
            for c in it.get("categories", []):
                dts = c.get("dataTypes") or [""]
                for dtp in dts:
                    detail.append((tid, tt, "", "", c.get("identifier"),
                                   clean(c.get("title")), clean(dtp)))
                    got = True
            if not got:
                detail.append((tid, tt, "", "", "", "", ""))
    policy = ""
    try:
        hdr = shelf_items(sm, "privacyHeader")[0]
        for v in (hdr.get("bodyText", {}).get("linkedSubstrings") or {}).values():
            if v.get("url"):
                policy = v["url"]
                break
    except Exception:
        pass
    return page_types, detail, policy


def load_pricing_matrix():
    """Headline monthly / annual / lifetime prices that the first-wave pricing
    job (notes 04, ../pricing/pricing_matrix.csv) verified from the store list
    or the company's own pricing page. Used only to label an in-app purchase
    whose own name carries no period, and only on an exact price match."""
    mpath = os.path.join(DATA_DIR, "pricing", "pricing_matrix.csv")
    rpath = os.path.join(DATA_DIR, "pricing", "appstore_iap_raw.csv")
    out = {}
    if not (os.path.exists(mpath) and os.path.exists(rpath)):
        return out
    ids = {}
    for r in csv.DictReader(open(rpath, encoding="utf-8")):
        ids[r["app"]] = r["apple_id"]
    ccmap = {"USD": "us", "AUD": "au", "GBP": "gb"}
    bad = re.compile(r"inferred|not determinable|not found|not sold|web|compiled|per adapty|per hevy", re.I)
    for r in csv.DictReader(open(mpath, encoding="utf-8")):
        aid = ids.get(r["app"])
        cc = ccmap.get((r.get("currency_country") or "")[:3])
        basis = (r.get("price_basis") or "").lower()
        if not aid or not cc or not (basis.startswith("store-reported") or basis.startswith("company-stated")):
            continue
        entry = {}
        for per in ("monthly", "annual", "lifetime"):
            cell = r.get(per) or ""
            if bad.search(cell):
                continue
            m = re.search(r"\d{1,4}\.\d{2}", cell)
            if m and float(m.group(0)) > 0:
                entry[per] = float(m.group(0))
        if entry:
            out[(aid, cc)] = entry
    return out


def url_domain(u):
    m = re.match(r"https?://([^/]+)", u or "")
    return m.group(1).lower() if m else ""


def main():
    apps = list(csv.DictReader(open(os.path.join(OUT_DIR, "ios_listing_app_set.csv"),
                                    encoding="utf-8")))
    fetched = {}
    if os.path.exists(FETCH_LOG):
        for line in open(FETCH_LOG, encoding="utf-8"):
            try:
                r = json.loads(line)
            except ValueError:
                continue
            fetched[(r["app_id"], r["cc"])] = r

    teardown, iaps, promoted, versions = [], [], [], []
    privacy_rows, privacy_detail, similar, events, corpus = [], [], [], [], []
    us_desc_prices = {}

    for a in apps:
        ccs = ["us"] + (["au", "gb"] if a["au_gb_set"] == "1" else [])
        if a.get("available_us_universe") == "0" and "gb" not in ccs:
            ccs.append("gb")      # GB fallback page for apps not sold in the US
        # version history and privacy labels are written once per app, from the
        # US page, or from the GB page when the app has no US listing
        primary_cc = "us"
        if load_page(a["app_id"], "us")[0] is None and "gb" in ccs:
            primary_cc = "gb"
        for cc in ccs:
            aid = a["app_id"]
            page, status = load_page(aid, cc)
            log = fetched.get((aid, cc), {})
            base = {
                "app_id": aid, "country": cc, "segment": a["segment"], "tier": a["tier"],
                "universe_name": a["name"], "universe_us_rating_count": a["us_rating_count"],
                "fetch_status": status if status != "ok" else "ok",
                "http_status": log.get("http", ""),
                "fetched_utc": log.get("fetched_utc", ""),
                "page_source": log.get("source", ""),
                "page_url": "https://apps.apple.com/%s/app/id%s" % (cc, aid),
            }
            if page is None:
                if log.get("status") and log.get("status") != "ok":
                    base["fetch_status"] = log["status"]
                teardown.append(base)
                continue
            sm = page.get("shelfMapping") or {}
            lock = page.get("lockup") or {}
            offer = page.get("titleOfferDisplayProperties") or {}
            dev = page.get("developerAction") or {}
            row = dict(base)
            title = clean(page.get("title"))
            # the developer's subtitle is "developerTagline"; when an app has none
            # the page fills the lockup "subtitle" slot with the category name
            tagline = lock.get("developerTagline")
            subtitle = clean(tagline) if tagline is not None else ""
            row.update({
                "canonical_url": page.get("canonicalURL") or "",
                "title": title, "title_chars": len(title),
                "subtitle": subtitle, "subtitle_chars": len(subtitle),
                "subtitle_slot_shown_on_page": clean(lock.get("subtitle")),
                "subtitle_is_category_fallback": int(tagline is None and bool(lock.get("subtitle"))),
                "developer": clean(dev.get("title")),
                "developer_id": (re.search(r"/id(\d+)", dev.get("pageUrl") or "") or [None, ""])[1],
                "bundle_id": lock.get("bundleId") or "",
                "is_free": int(bool(offer.get("isFree"))) if "isFree" in offer else "",
                "offer_button": clean((offer.get("titles") or {}).get("standard")),
                "has_iap_flag": int(bool(offer.get("hasInAppPurchases"))),
                "has_external_purchases_flag": int(bool(offer.get("hasExternalPurchases"))),
                "editors_choice": int(bool(lock.get("isEditorsChoice"))),
                "designed_for_note": clean(lock.get("tertiaryTitle")),
                "ios_binary_mac_compatible": int(bool(lock.get("isIOSBinaryMacOSCompatible"))),
                "app_platforms": ";".join(page.get("appPlatforms") or []),
            })
            # ---- ribbon badges
            for b in shelf_items(sm, "informationRibbon"):
                key = b.get("key")
                content = b.get("content") or {}
                if key == "rating":
                    row["rating_avg_badge"] = content.get("rating")
                    row["rating_count_badge"] = content.get("ratingCount")
                elif key == "contentRating":
                    row["age_rating"] = clean(content.get("contentRating"))
                elif key == "chartPosition":
                    row["chart_position"] = clean(content.get("position"))
                    row["chart_name"] = clean(b.get("caption"))
                elif key == "category":
                    row["category_badge"] = clean(b.get("caption"))
                elif key == "editorsChoice":
                    row["editors_choice"] = 1
                elif key == "languages":
                    row["language_badge"] = (clean(content.get("paragraphText")) + " " +
                                             clean(b.get("caption"))).strip()
            # ---- ratings histogram (5,4,3,2,1 stars)
            rt = shelf_items(sm, "productRatings")
            if rt:
                r0 = rt[0]
                counts = r0.get("ratingCounts") or []
                row["rating_avg"] = r0.get("ratingAverage")
                row["rating_count"] = r0.get("totalNumberOfRatings")
                if len(counts) == 5:
                    counts = [int(round(c)) for c in counts]
                    tot = sum(counts)
                    for i, star in enumerate((5, 4, 3, 2, 1)):
                        row["stars_%d" % star] = counts[i]
                        row["share_%d_star" % star] = round(counts[i] / tot, 4) if tot else ""
                    if tot:
                        row["rating_avg_from_histogram"] = round(
                            sum(s * c for s, c in zip((5, 4, 3, 2, 1), counts)) / tot, 3)
            # ---- information annotations
            compat = {}
            for an in shelf_items(sm, "information"):
                t = an.get("title")
                summ = clean(an.get("summary"))
                if t in ("Seller", "Provider"):
                    row["seller"] = summ
                    row["seller_label"] = t
                elif t == "Size":
                    row["size_text"] = summ
                    m = re.search(r"([\d.,]+)\s*(KB|MB|GB)", summ)   # also "Up to 395.6 MB"
                    if m:
                        v = float(m.group(1).replace(",", ""))
                        row["size_mb"] = round(v * {"KB": 1 / 1024.0, "MB": 1, "GB": 1024}[m.group(2)], 1)
                elif t == "Category":
                    row["category"] = summ
                elif t == "Compatibility":
                    row["compat_summary"] = summ
                    compat = compat_map(an)
                elif t == "Languages":
                    langs = ""
                    for it in an.get("items", []):
                        if it.get("$kind") == "linkableText":
                            langs = clean(raw_text(it))
                    if not langs:
                        langs = summ
                    lst = [x.strip() for x in langs.split(",") if x.strip()]
                    row["languages"] = "; ".join(lst)
                    row["language_count"] = len(lst)
                elif t in ("Age Rating", "Age Classification"):
                    row["age_rating_annotation"] = summ
                    desc = []
                    for it in an.get("items", []):
                        if it.get("$kind") == "linkableText":
                            desc.append(clean(raw_text(it)).replace("**", "").replace("\n", " | "))
                    row["age_rating_details"] = " || ".join(desc)[:400]
                elif t == "In-App Purchases":
                    pairs = [(clean(it.get("leadingText")), clean(it.get("trailingText")))
                             for it in an.get("items", []) if it.get("$kind") == "textPair"]
                    row["iap_summary"] = summ
                    row["n_iap_listed"] = len(pairs)
                    for rank, (nm, pr) in enumerate(pairs, 1):
                        iaps.append({
                            "app_id": aid, "country": cc, "segment": a["segment"], "tier": a["tier"],
                            "app_title": title, "iap_rank": rank, "iap_name": nm,
                            "price_text": pr, "price": parse_price(pr), "currency": CURRENCY[cc],
                            "period_from_name": period_from_name(nm, brand_of(title)),
                        })
                elif t == "Copyright":
                    row["copyright"] = summ
                elif t == "Location":
                    row["location_note"] = summ
                elif t == "Price":
                    row["price_annotation"] = summ
                else:
                    row.setdefault("other_annotations", "")
                    row["other_annotations"] += "%s=%s; " % (t, summ)
            row["n_iap_listed"] = row.get("n_iap_listed", 0)
            row["compat_devices"] = "; ".join(compat.keys())
            devmap = {"iPhone": "iphone", "iPad": "ipad", "iPod touch": "ipod", "Mac": "mac",
                      "Apple Vision": "vision", "Apple Watch": "watch", "Apple TV": "tv"}
            for label, short in devmap.items():
                txt = compat.get(label, "")
                row["supports_%s" % short] = int(label in compat)
                if short in ("iphone", "ipad", "mac", "vision", "watch", "tv"):
                    row["min_os_%s" % short] = min_os(txt)
            # ---- media
            for plat in ("phone", "pad", "watch", "tv", "mac", "messages", "vision"):
                items = shelf_items(sm, "product_media_%s_" % plat)
                row["n_screenshots_%s" % plat] = sum(1 for i in items if "screenshot" in i)
                row["n_videos_%s" % plat] = sum(1 for i in items if "video" in i)
            other_media = [k for k in sm if k.startswith("product_media_") and sm.get(k)
                           and k not in ("product_media_phone_", "product_media_pad_",
                                         "product_media_watch_", "product_media_tv_",
                                         "product_media_mac_", "product_media_messages_",
                                         "product_media_vision_")]
            row["other_media_shelves"] = ";".join(other_media)
            ph = shelf_items(sm, "product_media_phone_")
            if ph:
                first = ph[0].get("screenshot") or (ph[0].get("video") or {}).get("preview") or {}
                w, h = first.get("width") or 0, first.get("height") or 0
                row["phone_media_orientation"] = ("portrait" if h > w else "landscape") if w and h else ""
                row["phone_first_media_is_video"] = int("video" in ph[0])
            # ---- description
            desc = ""
            di = shelf_items(sm, "description")
            if di:
                desc = (di[0].get("paragraph") or {}).get("text") or ""
            desc = desc.replace("\r", "")
            row.update(describe_text(desc))
            if cc == "us":
                us_desc_prices[aid] = description_price_periods(desc)
            corpus.append({"app_id": aid, "country": cc, "segment": a["segment"], "tier": a["tier"],
                           "title": title, "subtitle": subtitle, "description": redact(desc)})
            # ---- version history
            vh = []
            try:
                vh = sm["mostRecentVersion"]["seeAllAction"]["pageData"]["shelves"][0]["items"]
            except Exception:
                vh = []
            mrv = shelf_items(sm, "mostRecentVersion")
            cur_ver, cur_date, cur_note = "", None, ""
            if mrv:
                cur_ver = clean(mrv[0].get("primarySubtitle")).replace("Version ", "")
                cur_date = parse_date(mrv[0].get("secondarySubtitle"))
                cur_note = mrv[0].get("text") or ""
            row["current_version"] = cur_ver
            row["current_version_date"] = cur_date.date().isoformat() if cur_date else ""
            row["days_since_last_update"] = (AS_OF - cur_date.date()).days if cur_date else ""
            row["current_release_note_chars"] = len(cur_note)
            dates = []
            for it in vh:
                d = parse_date(it.get("secondarySubtitle"))
                if d:
                    dates.append(d)
            row["n_versions_exposed"] = len(vh)
            row["oldest_version_exposed_date"] = min(dates).date().isoformat() if dates else ""
            if cc == primary_cc:
                for it in vh:
                    d = parse_date(it.get("secondarySubtitle"))
                    note = redact((it.get("text") or "").replace("\r", ""))
                    rec = {
                        "app_id": aid, "app_title": title, "segment": a["segment"], "tier": a["tier"],
                        "source_country": cc,
                        "version": clean(it.get("primarySubtitle")),
                        "release_date": d.date().isoformat() if d else "",
                        "release_datetime_utc": d.strftime("%Y-%m-%dT%H:%M:%SZ") if d else "",
                        "weekday": d.strftime("%a") if d else "",
                        "note_chars": len(note),
                        "note_is_generic": int(note_is_generic(note)),
                    }
                    for k in THEME_KEYS:
                        rec["theme_" + k] = int(bool(THEMES[k].search(note)))
                    rec["release_notes"] = note
                    versions.append(rec)
            # ---- privacy
            page_types, detail, policy = parse_privacy(sm)
            row["privacy_types"] = ";".join(t[0] or "" for t in page_types)
            row["privacy_policy_domain"] = url_domain(policy)
            for tid, short in (("DATA_USED_TO_TRACK_YOU", "track"), ("DATA_LINKED_TO_YOU", "linked"),
                               ("DATA_NOT_LINKED_TO_YOU", "not_linked")):
                cats = []
                for t in page_types:
                    if t[0] == tid:
                        cats = [c[0] for c in t[2]]
                row["privacy_%s" % short] = int(any(t[0] == tid for t in page_types))
                row["privacy_%s_categories" % short] = ";".join(cats)
                row["privacy_%s_n_categories" % short] = len(cats)
            row["privacy_not_collected"] = int(any(t[0] == "DATA_NOT_COLLECTED" for t in page_types))
            row["privacy_no_details"] = int(not page_types)
            if cc == primary_cc:
                agg = defaultdict(lambda: {"purposes": [], "data_types": [], "titles": None})
                for tid, tt, pid, pt, cid, ct, dtp in detail:
                    key = (tid, cid)
                    agg[key]["titles"] = (tt, ct)
                    if pid and pid not in agg[key]["purposes"]:
                        agg[key]["purposes"].append(pid)
                    if dtp and dtp not in agg[key]["data_types"]:
                        agg[key]["data_types"].append(dtp)
                    privacy_detail.append({
                        "app_id": aid, "app_title": title, "segment": a["segment"], "tier": a["tier"],
                        "source_country": cc,
                        "privacy_type": tid, "purpose": pid, "data_category": cid, "data_type": dtp})
                if not detail and page_types:
                    for t in page_types:
                        if not t[2]:
                            agg[(t[0], "")]["titles"] = (t[1], "")
                        for c in t[2]:
                            agg[(t[0], c[0])]["titles"] = (t[1], c[1])
                if not page_types:
                    agg[("NO_DETAILS_PROVIDED", "")]["titles"] = ("No details provided", "")
                for (tid, cid), v in agg.items():
                    privacy_rows.append({
                        "app_id": aid, "app_title": title, "segment": a["segment"], "tier": a["tier"],
                        "source_country": cc,
                        "privacy_type": tid, "privacy_type_title": v["titles"][0],
                        "data_category": cid, "data_category_title": v["titles"][1],
                        "purposes": ";".join(v["purposes"]),
                        "data_types": ";".join(v["data_types"])})
            # ---- promoted in-app purchases
            n_prom = 0
            for shelf in ("subscriptions", "inAppPurchases"):
                for it in shelf_items(sm, shelf):
                    n_prom += 1
                    odp = it.get("offerDisplayProperties") or {}
                    pre = ""
                    try:
                        pre = it["buttonAction"]["installRequiredAction"]["pageData"].get(
                            "preInstallOfferDescription") or ""
                    except Exception:
                        pre = ""
                    pre = clean(pre).replace("‍", "").replace("⁠", "")
                    promoted.append({
                        "app_id": aid, "country": cc, "segment": a["segment"], "tier": a["tier"],
                        "app_title": title, "shelf": shelf, "iap_name": clean(it.get("title")),
                        "product_identifier": it.get("productIdentifier") or "",
                        "is_subscription": int(bool(it.get("isSubscription"))),
                        "price_text": clean(odp.get("priceFormatted")),
                        "price": parse_price(odp.get("priceFormatted")),
                        "currency": CURRENCY[cc],
                        "apple_offer_text": pre,
                        "period_from_offer_text": period_from_offer_text(pre),
                        "has_free_trial_text": int("free for" in pre.lower() or "trial" in pre.lower()),
                        "iap_description": redact(clean(it.get("description")))[:300],
                    })
            row["n_promoted_iap"] = n_prom
            # ---- accessibility, events, featuring, developer shelf, capabilities, similar
            feats = []
            for it in shelf_items(sm, "accessibilityFeatures"):
                feats += [clean(f.get("title")) for f in it.get("features", [])]
            row["accessibility_features"] = "; ".join(feats)
            row["n_accessibility_features"] = len(feats)
            evs = shelf_items(sm, "appEvents")
            row["n_app_events"] = len(evs)
            for ev in evs:
                events.append({
                    "app_id": aid, "country": cc, "segment": a["segment"], "app_title": title,
                    "event_title": clean(ev.get("title")), "event_subtitle": clean(ev.get("subtitle")),
                    "event_kind": clean(ev.get("kind")), "start": (ev.get("startDate") or "")[:10],
                    "end": (ev.get("endDate") or "")[:10], "detail": redact(clean(ev.get("detail")))[:300]})
            for lk in shelf_items(sm, "notPurchasedLinks"):
                if clean(lk.get("text") or lk.get("title")) == "Developer Website":
                    row["developer_website_domain"] = url_domain(
                        (lk.get("clickAction") or {}).get("url") or "")
            row["has_editors_notes"] = int(bool(shelf_items(sm, "editorsChoiceProductReviews")))
            row["n_featured_in_stories"] = len(shelf_items(sm, "featuredIn"))
            row["featured_in_titles"] = " | ".join(
                clean(x.get("title")) for x in shelf_items(sm, "featuredIn"))[:300]
            row["n_more_by_developer_shown"] = len(shelf_items(sm, "moreByDeveloper"))
            row["capabilities"] = "; ".join(
                clean(x.get("title")) for x in shelf_items(sm, "capabilities"))
            sims = shelf_items(sm, "similarItems")
            row["n_similar_shown"] = len(sims)
            for rank, s in enumerate(sims, 1):
                similar.append({"app_id": aid, "country": cc, "segment": a["segment"],
                                "app_title": title, "rank": rank,
                                "similar_app_id": s.get("adamId") or "",
                                "similar_title": clean(s.get("title")),
                                "similar_subtitle": clean(s.get("developerTagline")
                                                          if s.get("developerTagline") is not None
                                                          else "")})
            teardown.append(row)

    # ---- second pass on IAP periods: promoted offer text, description, same price
    prom_period = {}
    for p in promoted:
        if p["period_from_offer_text"] and p["price"] is not None:
            prom_period.setdefault((p["app_id"], p["country"], p["iap_name"], p["price"]),
                                   p["period_from_offer_text"])
    by_app_cc = defaultdict(list)
    for r in iaps:
        by_app_cc[(r["app_id"], r["country"])].append(r)
    for (aid, cc), rows in by_app_cc.items():
        for r in rows:
            r["inferred_period"], r["period_basis"] = "", ""
            key = (aid, cc, r["iap_name"], r["price"])
            if key in prom_period:
                r["inferred_period"], r["period_basis"] = prom_period[key], "apple_offer_text"
            elif r["period_from_name"]:
                r["inferred_period"], r["period_basis"] = r["period_from_name"], "iap_name"
        if cc == "us":
            # a price that the description ties to a period, applied only to
            # subscription-like products (tier words in the name, or one name
            # sold at several prices)
            dp = us_desc_prices.get(aid) or {}
            n_prices = defaultdict(set)
            for r in rows:
                n_prices[r["iap_name"]].add(r["price"])
            for r in rows:
                if not r["inferred_period"] and r["price"] is not None:
                    ps = dp.get(round(r["price"], 2))
                    sublike = bool(SUBLIKE_RE.search(r["iap_name"])) or len(n_prices[r["iap_name"]]) >= 2
                    if ps and len(ps) == 1 and sublike:
                        r["inferred_period"], r["period_basis"] = list(ps)[0], "description_price"
    # AU / GB: inherit from the US row with the same name when that name maps to
    # exactly one period in the US list
    us_name_period = defaultdict(set)
    for r in iaps:
        if r["country"] == "us":
            # "" (no period found) is kept in the set: a name is only inherited
            # when EVERY US product of that name carries the same period
            us_name_period[(r["app_id"], r["iap_name"])].add(r["inferred_period"])
    for r in iaps:
        if r["country"] != "us" and not r["inferred_period"]:
            ps = us_name_period.get((r["app_id"], r["iap_name"]))
            if ps and len(ps) == 1 and "" not in ps:
                r["inferred_period"], r["period_basis"] = list(ps)[0], "us_same_name"
    # headline prices verified by the first-wave pricing job (exact price match only)
    matrix = load_pricing_matrix()
    for r in iaps:
        if not r["inferred_period"] and r["price"] is not None:
            entry = matrix.get((r["app_id"], r["country"])) or {}
            hits = [per for per, price in entry.items() if abs(price - r["price"]) < 0.005]
            if len(hits) == 1 and (SUBLIKE_RE.search(r["iap_name"]) or
                                   brand_of(r["app_title"]).lower()[:5] in r["iap_name"].lower()):
                r["inferred_period"], r["period_basis"] = hits[0], "pricing_matrix_note04"
    for r in iaps:
        if not r["inferred_period"]:
            r["inferred_period"], r["period_basis"] = "unknown", "not_inferable"

    # ---- write
    def write(name, rows, fields=None):
        if fields is None:
            fields = []
            for r in rows:
                for k in r:
                    if k not in fields:
                        fields.append(k)
        path = os.path.join(OUT_DIR, name)
        with open(path, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
            w.writeheader()
            for r in rows:
                w.writerow(r)
        print("%-34s %6d rows %8.1f KB" % (name, len(rows), os.path.getsize(path) / 1024.0))

    write("ios_listing_teardown.csv", teardown)
    write("ios_iap_prices.csv", iaps, [
        "app_id", "app_title", "segment", "tier", "country", "iap_rank", "iap_name",
        "price_text", "price", "currency", "inferred_period", "period_basis", "period_from_name"])
    write("ios_promoted_iap.csv", promoted)
    write("ios_version_history.csv", versions)
    write("ios_privacy_labels.csv", privacy_rows)
    write("ios_privacy_labels_detail.csv", privacy_detail)
    write("ios_similar_apps.csv", similar)
    write("ios_app_events.csv", events)
    cpath = os.path.join(OUT_DIR, "ios_listing_text_corpus.jsonl.gz")
    with gzip.open(cpath, "wt", encoding="utf-8") as g:
        for c in corpus:
            g.write(json.dumps(c, ensure_ascii=False) + "\n")
    print("%-34s %6d rows %8.1f KB" % ("ios_listing_text_corpus.jsonl.gz", len(corpus),
                                       os.path.getsize(cpath) / 1024.0))
    st = Counter((r["country"], r["fetch_status"]) for r in teardown)
    print("status:", dict(st))


if __name__ == "__main__":
    sys.exit(main())
