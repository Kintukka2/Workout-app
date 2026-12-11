#!/usr/bin/env python3
"""gp_07_listing_build.py — build the Google Play listing-teardown datasets (store data as of 11 Dec 2026).

Reads
  ../gp_listing/gp_listing_app_set.csv          app set written by gp_06_listing_fetch.mjs
  ../android/gp_apps_master.json, gp_universe.csv, gp_high_volume_publishers.csv   first-wave datasets
  first-wave listing cache (raw/android/apps)   screenshots, video, minimum Android version
  raw/gp_listing/{datasafety,permissions,similar,developer,apps}   caches written by gp_06_listing_fetch.mjs

Writes (../gp_listing/)
  gp_listing_teardown.csv        one row per app
  gp_data_safety.csv             one row per app x declared data type / security practice / section header
  gp_permissions.csv             one row per app x permission label
  gp_similar_edges.csv           one row per (source app, similar app)
  gp_developer_portfolios.csv    one row per developer; gp_developer_portfolio_apps.csv one row per portfolio app
  summary tables (gp_*_by_segment.csv, gp_similar_indegree.csv, gp_similar_communities.csv, ...)
  gp_listing_stats.json          every aggregate quoted in the notes
  gp_listing_data_dictionary.csv column meanings

Store-reported values are copied as they are; every derived column (shares, flags, classes, clusters) is the
analyst's computation. No address, e-mail or personal contact detail is read or written.
"""
import collections
import csv
import datetime as dt
import html
import json
import math
import os
import re
import statistics
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
DATA = HERE.parent
AND = DATA / 'android'
OUT = DATA / 'gp_listing'
RAW = Path(os.environ.get('GP_LISTING_RAW_DIR', '/tmp/claude-0/s/464126820108/scratchpad/raw/gp_listing'))
FIRST = Path(os.environ.get('GP_RAW_DIR', '/tmp/claude-0/s/464126820108/scratchpad/raw/android')) / 'apps'
ASOF = dt.date(2026, 12, 11)
SEGS = ['strength_tracker', 'ai_planner', 'programs_coaching', 'massmarket_home_workout', 'gym_chain_member',
        'coaching_platform_b2b', 'niche_discipline']
SEG_SHORT = {'strength_tracker': 'Tracker', 'ai_planner': 'AI planner', 'programs_coaching': 'Programs',
             'massmarket_home_workout': 'Home workout', 'gym_chain_member': 'Gym chain',
             'coaching_platform_b2b': 'B2B platform', 'niche_discipline': 'Niche'}
STATS = {'as_of': str(ASOF)}


def jload(p):
    try:
        with open(p, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def pct(n, d, nd=1):
    return round(100.0 * n / d, nd) if d else None


def med(xs, nd=2):
    xs = [x for x in xs if x is not None and not (isinstance(x, float) and math.isnan(x))]
    return round(statistics.median(xs), nd) if xs else None


def to_bool(v):
    return v is True or str(v).lower() == 'true'


def write_csv(name, rows, cols=None):
    df = rows if isinstance(rows, pd.DataFrame) else pd.DataFrame(rows)
    if cols:
        df = df.reindex(columns=cols)
    df.to_csv(OUT / name, index=False, lineterminator='\n', quoting=csv.QUOTE_MINIMAL)
    return len(df)


# ------------------------------------------------------------------------------------------------------------
# 1. Load
# ------------------------------------------------------------------------------------------------------------
aset = pd.read_csv(OUT / 'gp_listing_app_set.csv', dtype=str, keep_default_na=False)
master = {a['app_id']: a for a in jload(AND / 'gp_apps_master.json')}
universe = {r['app_id']: r for r in csv.DictReader(open(AND / 'gp_universe.csv', encoding='utf-8'))}
hv_pubs = {r['developer'] for r in csv.DictReader(open(AND / 'gp_high_volume_publishers.csv', encoding='utf-8'))}
SET_IDS = list(aset['app_id'])
SET = set(SET_IDS)
TOP80 = set(aset.loc[aset['in_top80'] == 'true', 'app_id'])


def dev_key(dev_id):
    return f'id_{dev_id}' if dev_id.isdigit() else 'name_' + re.sub(r'[^A-Za-z0-9]+', '_', dev_id)[:80]


def listing_details(app_id):
    """Scraper app() record for an app: first-wave cache if it holds a US listing, else this job's cache."""
    rec = jload(FIRST / f'{app_id}.json')
    if rec and rec.get('status') == 'ok' and rec.get('data'):
        return rec['data'], 'first_wave_cache', rec.get('fetched_at')
    rec = jload(RAW / 'apps' / f'{app_id}.json')
    if rec and rec.get('status') == 'ok' and rec.get('data'):
        return rec['data'], 'fresh_app_call', rec.get('fetched_at')
    return None, (rec or {}).get('status', 'not_fetched'), None


# ------------------------------------------------------------------------------------------------------------
# 2. Text helpers
# ------------------------------------------------------------------------------------------------------------
STOP = {'and', 'the', 'for', 'at', 'in', 'of', 'to', 'with', 'by', 'a', 'an', 'your', 'my', 'e', 'de', 'em', 'seu'}
GENERIC = set('''gym workout workouts tracker log logger planner plan plans fitness fit home exercise exercises training
trainer coach personal weight loss lose strength muscle build body bodybuilding abs app ai women men female
day days challenge timer interval tabata hiit cardio six pack belly fat burn legs leg buttocks arm biceps dumbbell
no equipment full daily lazy height increase diet program programs routine routines calisthenics stopwatch boxing
pushups push up minute pro free lite easy lifting weightlifting notebook diary journal well being wellbeing nutrition
online virtual mobile member portal ranked scriptable couples smart hybrid gain gains tone lift lifts reps sets
official club clubs studio class classes health wellness pilates yoga spa salon rpg game x 5x5 30 28 100 7 24
treino treinos academia aluno exercicio casa acompanhe supporter all one'''.split())


def title_tokens(t):
    return [w for w in re.findall(r"[^\W_]+(?:'[^\W_]+)?", t.lower().replace('・', ' ')) if w not in STOP]


# brand names made only of generic fitness words (the token rule alone would call these titles generic)
GENERIC_WORD_BRANDS = ('Smart Fit', 'Personal Virtual', 'Treino', 'The Body Coach', 'My Workout Plan', 'Gym Day')


def title_separator(t):
    for sep, name in ((':', 'colon'), (' - ', 'hyphen'), (' – ', 'dash'), ('|', 'pipe'), ('・', 'dot')):
        if sep in t:
            return name
    return 'none'


IMPERATIVE = set('''plan track build lose get take log lift train record optimize optimise sweat join enjoy download
access reach manage show stop learn workout achieve glow find stay burn have try start make unlock transform discover
improve boost reserve book use work'''.split())
SUPERLATIVE = re.compile(r"(\b(most|ultimate|no\. ?1|number one|best|cleanest|leading|smartest|easiest|fastest)\b|#1)", re.I)
FUNCTION_WORDS = set('a an the to for with and your you in at of that is are how it on by from our my or'.split())
EMOJI = re.compile('[\U0001F300-\U0001FAFF☀-➿\U0001F1E6-\U0001F1FF]')


def summary_features(s, title):
    s = (s or '').strip()
    low = s.lower()
    words = re.findall(r"[A-Za-z0-9#×']+", s)
    first = words[0].lower() if words else ''
    second = words[1].lower() if len(words) > 1 else ''
    imperative = first in IMPERATIVE
    if first == 'workout':  # usually a noun ("Workout tracker ..."); a verb only in "Workout with / at ..."
        imperative = second in ('with', 'at', 'anytime', 'anywhere')
    if first == 'access' and second == 'to':
        imperative = False
    brand = [w for w in title_tokens(title) if w not in GENERIC]
    f = {
        'summary_len': len(s),
        'summary_words': len(words),
        'sum_near_limit': len(s) >= 75,
        'sum_short': 0 < len(s) <= 35,
        'sum_imperative_start': imperative,
        'sum_question': '?' in s,
        'sum_exclaim': '!' in s,
        'sum_superlative': bool(SUPERLATIVE.search(s)),
        'sum_pipe': '|' in s,
        'sum_ampersand': '&' in s,
        'sum_numeral': bool(re.search(r'\d', s)),
        'sum_time_promise': bool(re.search(r'\b\d+\s*(day|days|min|minute|minutes|week|weeks|sec)\b', low)),
        'sum_second_person': bool(re.search(r'\b(you|your)\b', low)),
        'sum_mentions_ai': bool(re.search(r'\bai\b|smart|intelligent|adaptive', low)),
        'sum_mentions_free': bool(re.search(r'\bfree\b', low)),
        'sum_mentions_home': bool(re.search(r'\bhome\b|no equipment', low)),
        'sum_mentions_gym': bool(re.search(r'\bgym\b', low)),
        'sum_mentions_weight_loss': bool(re.search(r'lose weight|weight loss|burn|belly|fat\b', low)),
        'sum_mentions_strength_muscle': bool(re.search(r'strength|muscle|strong|bodybuild|lift', low)),
        'sum_mentions_tracking': bool(re.search(r'\btrack|\blog\b|tracker|diary|journal|notebook', low)),
        'sum_mentions_plan': bool(re.search(r'\bplan|planner|program|routine', low)),
        'sum_mentions_women': bool(re.search(r'\bwomen|woman|female|\bher\b|girls', low)),
        'sum_emoji': bool(EMOJI.search(s)),
        'sum_brand_in_summary': any(re.search(r'\b' + re.escape(b) + r'\b', low) for b in brand if len(b) > 2),
    }
    verbs = re.search(r"\b(is|are|has|have|helps?|lets?|gives?|tells?|makes?|keeps?|plans|picks)\b", low)
    seps = len(re.findall(r'[|,&:.]', s.rstrip('.!')))
    fw_share = sum(1 for w in words if w.lower() in FUNCTION_WORDS) / len(words) if words else 0
    f['sum_function_word_share'] = round(fw_share, 2)
    if not s:
        formula = 'empty'
    elif f['sum_question']:
        formula = 'question_hook'
    elif f['sum_imperative_start']:
        formula = 'imperative_benefit'
    elif f['sum_superlative']:
        formula = 'superlative_claim'
    elif re.match(r"(your|a personal trainer in your|pocket)", low):
        formula = 'companion_promise'
    elif re.search(r'\bofficial\b', low) or (f['sum_brand_in_summary'] and verbs):
        formula = 'brand_statement'
    elif not verbs and fw_share <= 0.12 and (seps >= 1 or len(words) <= 5):
        formula = 'keyword_stack'  # a list of search terms with (almost) no function words
    else:
        formula = 'descriptor_statement'
    f['summary_formula'] = formula
    return f


RC_THEMES = collections.OrderedDict([
    # English plus the Portuguese / Spanish / German words that occur in the set's release notes
    ('rc_bug_fixes', r'\bbugs?\b|bug ?fix|\bfix(es|ed|ing)?\b(?! (plan|program))|crash|\bissues?\b|stability|glitch|correç|corrigi|\berros?\b|fehlerbehebung|correcci'),
    ('rc_performance', r'performance|faster|speed|optimi[sz]|smoother|desempenho|rendimiento|leistung'),
    ('rc_improvements_generic', r'improvements?|enhancements?|minor (changes|updates)|general updates|tweaks|melhorias?|mejoras?|verbesserung'),
    ('rc_new_feature', r'\bnew\b|\badded\b|\badd(s|ing)? |introduc|\bcan now\b|\bnow (you|with|shows?|supports?|available|includes?|able|lets?|has|have)\b|\b(you|we|app|it|home|screen) now\b|no longer|feature|\bnov[oa]s?\b|novidade|\bagora\b|nuev[oa]|\bneue?\b'),
    ('rc_ai', r'\bAI\b|\bIA\b|artificial intelligence|\bGPT\b|chatbot|smart coach|machine learning'),
    ('rc_wearable', r'wear ?os|\bwatch\b|smartwatch|garmin|fitbit|whoop|oura|wearable|heart rate|polar\b'),
    ('rc_health_platform', r'health connect|google fit|samsung health|strava|apple health|health sync'),
    ('rc_ui_design', r'redesign|new look|fresher look|new design|design changes|\bUI\b|\bUX\b|interface|dark (mode|theme)|\btheme|widget|layout|navigation|\btab\b'),
    ('rc_content', r'(new|more|added|fresh|improved)\b[^.\n]{0,40}\b(exercises?|workouts?|programs?|plans?|routines?|challenges?|classes|videos?|recipes?|trainers?)'),
    ('rc_tracking_stats', r'\blog(ging)?\b|\btrack(ing|er)?\b|history|charts?|graphs?|statistic|\bstats\b|progress|\bPRs?\b|records?|1RM|rest timer|superset|export|backup'),
    ('rc_social', r'friends?|social|community|\bshare|sharing|\bfeed\b|leaderboard|comments?|follow|amigos|desafios'),
    ('rc_nutrition', r'nutrition|\bmeals?\b|calorie|macro|recipe|\bdiet|\bfood'),
    ('rc_subscription_pricing', r'subscription|premium|\bpurchase|billing|\bprice|\btrial|\boffer|discount|\bsale\b|black friday|\bplanos?\b.*\bcompra|compra de planos'),
    ('rc_language', r'language|locali[sz]|translat'),
])
RC_COMPILED = {k: re.compile(v, re.I) for k, v in RC_THEMES.items()}


def recent_change_features(txt):
    t = html.unescape(re.sub(r'<br\s*/?>', '\n', txt or '')).strip()
    f = {'rc_len': len(t), 'rc_empty': len(t) == 0}
    for k, rx in RC_COMPILED.items():
        f[k] = bool(rx.search(t)) if t else False
    specific = [k for k in RC_THEMES if k not in ('rc_bug_fixes', 'rc_performance', 'rc_improvements_generic') and f[k]]
    # boilerplate = a short note that only speaks of fixes / performance / improvements
    f['rc_generic_only'] = bool(t) and not specific and len(t) <= 200 and (f['rc_bug_fixes'] or f['rc_performance'] or f['rc_improvements_generic'])
    f['rc_other_text'] = bool(t) and not specific and not f['rc_generic_only']
    f['rc_names_a_change'] = bool(specific)
    f['rc_specific_themes_n'] = len(specific)
    return f


# ------------------------------------------------------------------------------------------------------------
# 3. Data safety
# ------------------------------------------------------------------------------------------------------------
DS_CATS = ['Personal info', 'Financial info', 'Health and fitness', 'Location', 'Messages', 'Photos and videos', 'Audio',
           'Files and docs', 'Calendar', 'Contacts', 'App activity', 'Web browsing', 'App info and performance',
           'Device or other IDs']
DS_SLUG = {c: re.sub(r'[^a-z]+', '_', c.lower()).strip('_') for c in DS_CATS}
DS_PURPOSES = ['App functionality', 'Analytics', 'Developer communications', 'Advertising or marketing',
               'Fraud prevention, security, and compliance', 'Personalization', 'Account management']
PRACTICES = {
    'Data is encrypted in transit': 'ds_encrypted_in_transit',
    'Data isn’t encrypted': 'ds_not_encrypted',
    'You can request that data be deleted': 'ds_deletion_request',
    'Data can’t be deleted': 'ds_cannot_delete',
    'Independent security review': 'ds_independent_review',
    'Committed to follow the Play Families Policy': 'ds_families_policy',
}


def split_purposes(p):
    p = (p or '').replace('Fraud prevention, security, and compliance', 'FRAUD')
    return [('Fraud prevention, security, and compliance' if x == 'FRAUD' else x) for x in (y.strip() for y in p.split(',')) if x]


def data_safety(app_id):
    rec = jload(RAW / 'datasafety' / f'{app_id}.json')
    flags = {'ds_status': (rec or {}).get('status', 'not_fetched')}
    long_rows = []
    if not rec or rec.get('status') != 'ok':
        return flags, long_rows
    d = rec['data']
    h = rec.get('headers') or {}
    flags['ds_section_present'] = bool(rec.get('raw_node'))
    flags['ds_shared_header'] = h.get('shared_header')
    flags['ds_collected_header'] = h.get('collected_header')
    flags['ds_declares_no_collection'] = h.get('collected_header') == 'No data collected'
    flags['ds_declares_no_sharing'] = h.get('shared_header') == 'No data shared with third parties'
    for direction, key, short in (('collected', 'collectedData', 'col'), ('shared', 'sharedData', 'shr')):
        items = d.get(key) or []
        cats = collections.OrderedDict()
        purposes = set()
        for x in items:
            cats.setdefault(x['type'], []).append(x['data'])
            ps = split_purposes(x.get('purpose'))
            purposes.update(ps)
            long_rows.append({'record_type': direction, 'category': x['type'], 'data_type': x['data'],
                              'optional': bool(x.get('optional')), 'purposes': '; '.join(ps)})
        flags[f'ds_{short}_any'] = len(items) > 0
        flags[f'ds_{short}_types_n'] = len(items)
        flags[f'ds_{short}_categories_n'] = len(cats)
        flags[f'ds_{short}_required_types_n'] = sum(1 for x in items if not x.get('optional'))
        for c in DS_CATS:
            flags[f'ds_{short}_{DS_SLUG[c]}'] = c in cats
        for p in DS_PURPOSES:
            flags[f'ds_{short}_purpose_{re.sub(r"[^a-z]+", "_", p.lower()).strip("_")[:22]}'] = p in purposes
        types = {x['data'] for x in items}
        for t, col in (('Precise location', 'precise_location'), ('Approximate location', 'approx_location'),
                       ('Fitness info', 'fitness_info'), ('Health info', 'health_info'), ('Email address', 'email'),
                       ('Name', 'name'), ('User IDs', 'user_ids'), ('Phone number', 'phone'), ('Purchase history', 'purchase_history'),
                       ('Photos', 'photos'), ('Contacts', 'contacts_list'), ('Sexual orientation', 'sexual_orientation')):
            flags[f'ds_{short}_t_{col}'] = t in types
        unknown = [c for c in cats if c not in DS_CATS]
        if unknown:
            print('WARNING unknown data-safety category', app_id, unknown, file=sys.stderr)
    practices = [x['practice'] for x in (d.get('securityPractices') or [])]
    for p in practices:
        long_rows.append({'record_type': 'security_practice', 'category': 'Security practices', 'data_type': p, 'optional': '', 'purposes': ''})
        if p not in PRACTICES:
            print('WARNING unknown security practice', app_id, p, file=sys.stderr)
    for p, col in PRACTICES.items():
        flags[col] = p in practices
    flags['ds_security_section'] = len(practices) > 0
    for hdr in ('shared_header', 'collected_header'):
        if h.get(hdr):
            long_rows.append({'record_type': 'section_header', 'category': hdr.replace('_header', ''), 'data_type': h[hdr], 'optional': '', 'purposes': ''})
    flags['ds_privacy_policy_link'] = bool(d.get('privacyPolicyUrl'))
    return flags, long_rows


# ------------------------------------------------------------------------------------------------------------
# 4. Permissions
# ------------------------------------------------------------------------------------------------------------
# Sensitive classes asked for in the brief -> regular expressions over Play's permission labels.
PERM_CLASSES = collections.OrderedDict([
    ('location_precise', r'precise location'),
    ('location_approx', r'approximate location'),
    ('location_background', r'location in the background|background location'),
    ('camera', r'take pictures and videos'),
    ('microphone', r'record audio'),
    ('body_sensors', r'body sensors'),
    ('activity_recognition', r'physical activity|activity recognition'),
    ('bluetooth', r'bluetooth'),
    ('nearby_devices', r'nearby devices|advertise to nearby|relative position'),
    ('contacts', r'read your contacts|modify your contacts'),
    ('accounts', r'find accounts on the device|use accounts on the device|add or remove accounts|create accounts and set passwords'),
    ('storage', r'USB storage|shared storage|read (image|video|audio) files'),
    ('notifications', r'notification'),
    ('billing', r'billing'),
    ('advertising_id', r'advertising ID'),
    ('phone_state', r'read phone status and identity|directly call phone numbers|read call log'),
    ('calendar', r'calendar'),
    ('run_at_startup', r'run at startup'),
    ('draw_over_apps', r'draw over other apps'),
    ('nfc', r'Near Field Communication'),
    ('foreground_service', r'foreground service'),
    ('wake_lock', r'prevent device from sleeping'),
    ('exact_alarm', r'alarm'),
    ('license_check', r'license check'),
    ('install_packages', r'install packages|request install'),
    ('health_connect', r'health connect|read (steps|heart rate|exercise|sleep|weight)|write (steps|exercise|weight)'),
])
PERM_RX = {k: re.compile(v, re.I) for k, v in PERM_CLASSES.items()}


def perm_class(label):
    for k, rx in PERM_RX.items():
        if rx.search(label):
            return k
    return 'other'


def permissions(app_id):
    rec = jload(RAW / 'permissions' / f'{app_id}.json')
    flags = {'perm_status': (rec or {}).get('status', 'not_fetched')}
    rows = []
    if not rec or rec.get('status') != 'ok':
        return flags, rows
    seen = set()
    labels = set()
    for x in rec.get('data') or []:
        key = (x.get('type'), x.get('permission'))
        if key in seen or not x.get('permission'):
            continue
        seen.add(key)
        labels.add(x['permission'])
        rows.append({'play_group': x.get('type'), 'permission': x['permission'], 'sensitive_class': perm_class(x['permission'])})
    classes = {perm_class(lbl) for lbl in labels}
    flags['perm_null_payload'] = bool(rec.get('null_payload'))
    flags['perm_labels_n'] = len(labels)
    for k in PERM_CLASSES:
        flags[f'perm_{k}'] = k in classes
    flags['perm_location_any'] = bool(classes & {'location_precise', 'location_approx', 'location_background'})
    flags['perm_sensitive_classes_n'] = len(classes & {'location_precise', 'location_approx', 'camera', 'microphone', 'body_sensors',
                                                        'activity_recognition', 'bluetooth', 'contacts', 'storage', 'phone_state', 'calendar'})
    return flags, rows


# ------------------------------------------------------------------------------------------------------------
# 5. Per-app table
# ------------------------------------------------------------------------------------------------------------
def shot_classes(dims):
    out = {'screenshots_phone_like': 0, 'screenshots_tablet_like': 0, 'screenshots_square_watch': 0, 'screenshots_unknown_size': 0}
    groups = set()
    for d in dims or []:
        if not d or len(d) < 2 or not d[0] or not d[1]:
            out['screenshots_unknown_size'] += 1
            continue
        groups.add(tuple(d))
        r = max(d) / min(d)
        if r < 1.1:
            out['screenshots_square_watch'] += 1
        elif r < 1.65:
            out['screenshots_tablet_like'] += 1
        else:
            out['screenshots_phone_like'] += 1
    out['screenshot_size_groups'] = len(groups)
    return out


rows, ds_long, perm_long = [], [], []
for _, s in aset.iterrows():
    aid = s['app_id']
    m = master[aid]
    u = universe[aid]
    raw, _src, _ = listing_details(aid)
    raw = raw or {}
    sim = jload(RAW / 'similar' / f'{aid}.json') or {}
    snap = sim.get('listing') or {}
    r = collections.OrderedDict()
    r['app_id'] = aid
    r['title'] = m['title']
    r['developer'] = m['developer']
    r['developer_country'] = m.get('developer_country') or ''
    r['segment'] = s['segment']
    r['subsegment'] = u.get('subsegment', '')
    r['tier'] = int(s['tier'])
    r['selection_basis'] = s['selection_basis']
    r['installs_rank_in_set'] = int(s['installs_rank_in_set'])
    r['in_top80'] = s['in_top80'] == 'true'
    r['high_volume_publisher'] = bool(m.get('high_volume_publisher')) or m['developer'] in hv_pubs
    r['store_url'] = f'https://play.google.com/store/apps/details?id={aid}&hl=en&gl=us'
    # scale and ratings (store-reported, first-wave listing fetch)
    r['installs_bucket'] = m['installs_bucket']
    r['max_installs'] = m['max_installs']
    r['ratings'] = m['ratings'] if m['ratings'] != '' else None
    r['reviews'] = m['reviews'] if m['reviews'] != '' else None
    r['score'] = m['score'] if m['score'] != '' else None
    hist = [m.get(f'hist_{i}') for i in range(1, 6)]
    hist = [h if isinstance(h, (int, float)) else None for h in hist]
    tot = sum(h for h in hist if h is not None)
    for i in range(5):
        r[f'hist_{i + 1}'] = hist[i]
    for i in range(5):
        r[f'share_{i + 1}star'] = round(hist[i] / tot, 4) if tot and hist[i] is not None else None
    if tot:
        mean = sum((i + 1) * hist[i] for i in range(5)) / tot
        r['share_1_2star'] = round((hist[0] + hist[1]) / tot, 4)
        r['share_extremes_1_or_5'] = round((hist[0] + hist[4]) / tot, 4)
        r['rating_sd'] = round(math.sqrt(sum(hist[i] * ((i + 1) - mean) ** 2 for i in range(5)) / tot), 3)
        r['one_star_share_of_non5'] = round(hist[0] / (tot - hist[4]), 4) if tot - hist[4] > 0 else None
    else:
        r['share_1_2star'] = r['share_extremes_1_or_5'] = r['rating_sd'] = r['one_star_share_of_non5'] = None
    r['ratings_per_100_installs'] = round(100 * r['ratings'] / r['max_installs'], 3) if r['ratings'] and r['max_installs'] else None
    r['reviews_per_100_ratings'] = round(100 * r['reviews'] / r['ratings'], 2) if r['ratings'] and r['reviews'] else None
    # monetisation
    r['free'] = bool(m['free'])
    r['price'] = m['price']
    r['currency'] = m['currency']
    r['offers_iap'] = bool(m['offers_iap'])
    r['iap_range'] = m['iap_range']
    r['iap_min'] = m['iap_min'] if m['iap_min'] != '' else None
    r['iap_max'] = m['iap_max'] if m['iap_max'] != '' else None
    r['ad_supported'] = bool(m['ad_supported'])
    r['monetization_model'] = ('paid_upfront' if not r['free'] else
                               'free_iap_and_ads' if r['offers_iap'] and r['ad_supported'] else
                               'free_iap_no_ads' if r['offers_iap'] else
                               'free_ads_no_iap' if r['ad_supported'] else 'free_no_iap_no_ads')
    r['play_pass'] = bool(raw.get('isAvailableInPlayPass'))
    # recency and age
    r['released_date'] = m['released_date']
    rel = dt.date.fromisoformat(m['released_date']) if m['released_date'] else None
    upd = dt.date.fromisoformat(m['updated_date']) if m['updated_date'] else None
    r['release_year'] = rel.year if rel else None
    r['age_years'] = round((ASOF - rel).days / 365.25, 2) if rel else None
    r['updated_date'] = m['updated_date']
    r['days_since_update'] = (ASOF - upd).days if upd else None
    for n in (30, 90, 365):
        r[f'updated_within_{n}d'] = (r['days_since_update'] is not None and r['days_since_update'] <= n)
    r['version'] = m['version']
    r['min_android'] = raw.get('androidVersion')
    r['content_rating'] = m['content_rating']
    r['available_us'] = raw.get('available')
    # release notes
    r.update(recent_change_features(m.get('recent_changes') or ''))
    # listing text
    t = m['title']
    toks = title_tokens(t)
    r['title_len'] = len(t)
    r['title_words'] = len(t.split())
    r['title_separator'] = title_separator(t)
    r['title_generic_only'] = bool(toks) and all(w in GENERIC for w in toks) and not t.startswith(GENERIC_WORD_BRANDS)
    r['title_brand_tokens'] = ' '.join(w for w in toks if w not in GENERIC)
    for kw in ('gym', 'workout', 'tracker', 'log', 'planner', 'plan', 'fitness', 'ai', 'home', 'coach', 'trainer', 'strength', 'women'):
        r[f'title_kw_{kw}'] = any(w == kw or (kw in ('workout', 'plan') and w == kw + 's') for w in toks)
    r['summary'] = m['summary']
    r.update(summary_features(m['summary'], t))
    desc = m.get('description') or ''
    r['description_chars'] = len(desc)
    r['description_words'] = len(desc.split())
    r['screenshots_total'] = len(raw.get('screenshots') or []) if raw else None
    r.update(shot_classes(snap.get('screenshots')) if snap else {'screenshots_phone_like': None, 'screenshots_tablet_like': None,
                                                                 'screenshots_square_watch': None, 'screenshots_unknown_size': None,
                                                                 'screenshot_size_groups': None})
    r['has_video'] = bool(raw.get('video')) or bool(snap.get('video'))
    r['has_header_image'] = bool(raw.get('headerImage'))
    r['has_developer_website'] = bool(raw.get('developerWebsite'))
    # same-day consistency of counters (second listing view taken with the similar-apps request)
    r['snapshot2_max_installs'] = snap.get('max_installs')
    r['snapshot2_ratings'] = snap.get('ratings')
    # data safety and permissions
    f, lr = data_safety(aid)
    r.update(f)
    for x in lr:
        ds_long.append({'app_id': aid, 'title': m['title'], 'segment': s['segment'], **x})
    f, lr = permissions(aid)
    r.update(f)
    for x in lr:
        perm_long.append({'app_id': aid, 'title': m['title'], 'segment': s['segment'], **x})
    rows.append(r)

T = pd.DataFrame(rows)

# ------------------------------------------------------------------------------------------------------------
# 6. Developer portfolios
# ------------------------------------------------------------------------------------------------------------
MONTHS = {m: i + 1 for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}


def parse_released(txt):
    mt = re.match(r'([A-Z][a-z]{2}) (\d{1,2}), (\d{4})', txt or '')
    return dt.date(int(mt.group(3)), MONTHS[mt.group(1)], int(mt.group(2))) if mt and mt.group(1) in MONTHS else None


def dev_portfolio(dev_id, name):
    """Union of the developer-page lists: the name-addressed page first (second pass, numeric ids and home-storefront
    retries), then the first-pass page. For numeric ids only entries carrying the same developer name are kept."""
    out, seen, status, capped, countries = [], set(), [], False, []
    for tag, folder in (('name_page', 'developer_byname'), ('first_page', 'developer')):
        rec = jload(RAW / folder / f'{dev_key(dev_id)}.json')
        if not rec:
            continue
        status.append(f"{tag}:{rec.get('status')}")
        if rec.get('status') != 'ok':
            continue
        capped = capped or bool(rec.get('capped_at_250'))
        countries.append(rec.get('country', 'us'))
        for x in rec.get('apps') or []:
            if not x.get('appId') or x['appId'] in seen:
                continue
            if tag == 'name_page' and dev_id.isdigit() and x.get('developer') != name:
                continue
            seen.add(x['appId'])
            out.append(x)
    return out, '; '.join(status) or 'not_fetched', capped, '/'.join(sorted(set(countries)))


dev_rows, dev_app_rows = [], []
dev_of_app = {}
for dev_id, grp in aset.groupby('developer_id', sort=False):
    name = grp.iloc[0]['developer']
    page_apps, page_status, page_capped, page_country = dev_portfolio(dev_id, name)
    rec = {'status': page_status, 'capped_at_250': page_capped}
    page_ids = [a['appId'] for a in page_apps]
    set_ids = list(grp['app_id'])
    # union: apps on the developer page plus set apps of the same developer id that the page did not return
    all_ids = page_ids + [a for a in set_ids if a not in page_ids]
    det_n = 0
    inst_sum = rat_sum = 0
    hf_n = paid_n = ads_n = iap_n = 0
    genres = collections.Counter()
    top = (None, -1, None)
    rel_years = []
    for i, aid in enumerate(all_ids):
        d, src, _ = listing_details(aid)
        title = (d or {}).get('title') or next((a['title'] for a in page_apps if a['appId'] == aid), master.get(aid, {}).get('title', ''))
        row = {'developer': name, 'developer_id': dev_id, 'app_id': aid, 'title': title, 'on_developer_page': aid in page_ids,
               'page_rank': page_ids.index(aid) + 1 if aid in page_ids else None, 'in_app_set': aid in SET,
               'listing_source': src}
        if d:
            det_n += 1
            mi = d.get('maxInstalls') or 0
            inst_sum += mi
            rat_sum += d.get('ratings') or 0
            genres[d.get('genreId') or ''] += 1
            hf_n += d.get('genreId') == 'HEALTH_AND_FITNESS'
            paid_n += (d.get('free') is False)
            ads_n += bool(d.get('adSupported'))
            iap_n += bool(d.get('offersIAP'))
            if mi > top[1]:
                top = (aid, mi, title)
            rd = parse_released(d.get('released'))
            if rd:
                rel_years.append(rd.year)
            upd = dt.datetime.fromtimestamp(d['updated'] / 1000, dt.timezone.utc).date() if d.get('updated') else None
            row.update({'detail_storefront': (jload(FIRST / f'{aid}.json') or jload(RAW / 'apps' / f'{aid}.json') or {}).get('detail_country'),
                        'genre_id': d.get('genreId'), 'max_installs': mi, 'installs_bucket': d.get('installs'), 'ratings': d.get('ratings'),
                        'score': round(d['score'], 3) if d.get('score') else None, 'free': d.get('free'), 'offers_iap': bool(d.get('offersIAP')),
                        'ad_supported': bool(d.get('adSupported')), 'released_date': str(rd) if rd else '', 'updated_date': str(upd) if upd else '',
                        'segment_first_wave': master.get(aid, {}).get('segment', '')})
        dev_app_rows.append(row)
        dev_of_app[aid] = name
    seg_counts = collections.Counter(grp['segment'])
    dev_rows.append({
        'developer': name, 'developer_id': dev_id, 'developer_country': master[set_ids[0]].get('developer_country') or '',
        'high_volume_publisher': name in hv_pubs,
        'developer_page_status': rec.get('status', 'not_fetched'), 'developer_page_storefront': page_country,
        'apps_in_set': len(set_ids), 'set_segments': '; '.join(f'{k} {v}' for k, v in seg_counts.most_common()),
        'apps_on_developer_page': len(page_ids), 'developer_page_capped_at_250': bool(rec.get('capped_at_250')),
        'set_apps_missing_from_page': sum(1 for a in set_ids if a not in page_ids),
        'portfolio_apps': len(all_ids), 'portfolio_apps_with_listing': det_n,
        'combined_max_installs': inst_sum, 'combined_ratings': rat_sum,
        'set_apps_max_installs': int(sum(master[a]['max_installs'] or 0 for a in set_ids)),
        'top_app_id': top[0], 'top_app_title': top[2], 'top_app_max_installs': top[1] if top[1] >= 0 else None,
        'top_app_share_of_installs': round(top[1] / inst_sum, 3) if inst_sum else None,
        'health_fitness_apps': hf_n, 'other_genre_apps': det_n - hf_n,
        'genres': '; '.join(f'{k} {v}' for k, v in genres.most_common(6)),
        'paid_apps': paid_n, 'ad_supported_apps': ads_n, 'iap_apps': iap_n,
        'first_release_year': min(rel_years) if rel_years else None, 'latest_release_year': max(rel_years) if rel_years else None,
        'apps_released_2025_2026': sum(1 for y in rel_years if y >= 2025),
    })
D = pd.DataFrame(dev_rows).sort_values('combined_max_installs', ascending=False).reset_index(drop=True)
DA = pd.DataFrame(dev_app_rows)

# publisher type (analyst rule; see data dictionary)
port_n = dict(zip(D['developer_id'], D['portfolio_apps']))


def publisher_type(row, dev_id):
    if row['high_volume_publisher']:
        return 'high_volume_studio'
    if row['segment'] == 'gym_chain_member':
        return 'gym_operator_or_aggregator'
    if row['segment'] == 'coaching_platform_b2b':
        return 'b2b_software_vendor'
    if row['subsegment'] == 'brand_or_influencer':
        return 'brand_or_creator'
    n = port_n.get(dev_id, 0)
    return 'single_app_specialist' if n <= 1 else 'small_portfolio_specialist' if n <= 5 else 'multi_app_publisher'


dev_id_of = dict(zip(aset['app_id'], aset['developer_id']))
T['publisher_type'] = [publisher_type(r, dev_id_of[r['app_id']]) for _, r in T.iterrows()]
T['dev_portfolio_apps'] = [port_n.get(dev_id_of[a]) for a in T['app_id']]
dcomb = dict(zip(D['developer_id'], D['combined_max_installs']))
T['dev_combined_max_installs'] = [dcomb.get(dev_id_of[a]) for a in T['app_id']]
T['app_share_of_dev_installs'] = [round(mi / dcomb[dev_id_of[a]], 3) if dcomb.get(dev_id_of[a]) else None for a, mi in zip(T['app_id'], T['max_installs'])]
PTYPE = dict(zip(T['app_id'], T['publisher_type']))
D['publisher_types_in_set'] = [
    '; '.join(sorted({PTYPE[a] for a in aset.loc[aset['developer_id'] == d, 'app_id']})) for d in D['developer_id']]

# ------------------------------------------------------------------------------------------------------------
# 7. Similar-apps graph
# ------------------------------------------------------------------------------------------------------------
TITLE_CLASS = [
    ('women_focus', r"\bwom[ae]n|\bfemale|\bgirls?\b|\bher\b|\bshe\b|pilates|booty|butt"),
    ('nutrition_diet', r'calorie|macro|\bdiet|fasting|nutrition|\bmeal|\bfood|keto|recipe'),
    ('running_walking_cycling', r'\brun|running|\bwalk|step counter|pedometer|cycling|\bbike|\bride'),
    ('yoga_stretch_mobility', r'yoga|stretch|mobility|flexib|splits'),
    ('health_tracking', r'blood|heart rate|sleep|period|ovulation|water|bmi|weight track|glp'),
    ('timer_tool', r'timer|stopwatch|counter|calculator'),
    ('gym_strength', r"\bgym|strength|lift|bodybuild|muscle|dumbbell|barbell|5x5|powerlift"),
    ('home_workout', r'home workout|workout at home|no equipment|\babs\b|six pack|belly|lose weight|weight loss|30 day|hiit|7 minute'),
]
TITLE_CLASS_RX = [(k, re.compile(v, re.I)) for k, v in TITLE_CLASS]


def title_class(t):
    for k, rx in TITLE_CLASS_RX:
        if rx.search(t or ''):
            return k
    return 'other'


edges = []
node_title, node_dev = {}, {}
sim_status = {}
for aid in SET_IDS:
    rec = jload(RAW / 'similar' / f'{aid}.json')
    sim_status[aid] = (rec or {}).get('status', 'not_fetched')
    if not rec or rec.get('status') != 'ok':
        continue
    rail = {x['appId']: i + 1 for i, x in enumerate(rec.get('inline') or [])}
    cluster = rec.get('cluster') or []
    seen = set()
    for x in cluster:
        if x['appId'] == aid or x['appId'] in seen:
            continue
        seen.add(x['appId'])
        node_title.setdefault(x['appId'], x.get('title'))
        node_dev.setdefault(x['appId'], x.get('developer'))
        edges.append({'source_app_id': aid, 'target_app_id': x['appId'], 'rank': x['rank'], 'on_listing_rail': x['appId'] in rail,
                      'rail_rank': rail.get(x['appId']), 'target_title': x.get('title'), 'target_developer': x.get('developer'),
                      'target_score': round(x['score'], 2) if x.get('score') else None})
    # rail apps that are not on the first cluster page (kept with rank blank)
    for tid, rr in rail.items():
        if tid in seen or tid == aid:
            continue
        x = (rec.get('inline') or [])[rr - 1]
        node_title.setdefault(tid, x.get('title'))
        node_dev.setdefault(tid, x.get('developer'))
        edges.append({'source_app_id': aid, 'target_app_id': tid, 'rank': None, 'on_listing_rail': True, 'rail_rank': rr,
                      'target_title': x.get('title'), 'target_developer': x.get('developer'), 'target_score': round(x['score'], 2) if x.get('score') else None})
E = pd.DataFrame(edges)
seg_of = dict(zip(T['app_id'], T['segment']))
title_of = dict(zip(T['app_id'], T['title']))
dev_name_of = dict(zip(T['app_id'], T['developer']))
if len(E):
    E['source_title'] = E['source_app_id'].map(title_of)
    E['source_segment'] = E['source_app_id'].map(seg_of)
    E['source_in_top80'] = E['source_app_id'].isin(TOP80)
    E['target_in_set'] = E['target_app_id'].isin(SET)
    E['target_segment'] = [seg_of.get(t) or (master[t]['segment'] if t in master and master[t].get('segment') else 'not_in_first_wave_dataset') for t in E['target_app_id']]
    E['target_max_installs'] = [master[t]['max_installs'] if t in master and master[t].get('max_installs') != '' else None for t in E['target_app_id']]
    E['same_developer'] = [dev_name_of[s] == d for s, d in zip(E['source_app_id'], E['target_developer'])]
    E['target_title_class'] = [title_class(t) for t in E['target_title']]
T['similar_status'] = T['app_id'].map(sim_status)

# ---- Louvain community detection (deterministic; undirected, unweighted union of similar links) ----------------


def louvain(adj):
    """adj: {u: {v: w}} symmetric, no self loops. Returns {node: community id} and modularity."""
    graph = {u: dict(nb) for u, nb in adj.items()}
    members = {u: [u] for u in graph}
    while True:
        k = {u: sum(nb.values()) for u, nb in graph.items()}
        m2 = sum(k.values())
        if m2 == 0:
            break
        com = {u: u for u in graph}
        tot = dict(k)
        moved_any = False
        improved = True
        order = sorted(graph, key=str)
        sweeps = 0
        while improved and sweeps < 100:
            improved = False
            sweeps += 1
            for u in order:
                cu = com[u]
                wts = collections.defaultdict(float)
                for v, w in graph[u].items():
                    if v != u:
                        wts[com[v]] += w
                tot[cu] -= k[u]
                best, best_gain = cu, wts.get(cu, 0.0) - k[u] * tot[cu] / m2
                for c in sorted(wts, key=str):
                    gain = wts[c] - k[u] * tot[c] / m2
                    if gain > best_gain + 1e-12:
                        best, best_gain = c, gain
                tot[best] += k[u]
                if best != cu:
                    com[u] = best
                    improved = True
                    moved_any = True
        if not moved_any:
            break
        new_graph = collections.defaultdict(lambda: collections.defaultdict(float))
        new_members = collections.defaultdict(list)
        for u in graph:
            new_members[com[u]].extend(members[u])
            for v, w in graph[u].items():
                new_graph[com[u]][com[v]] += w
        graph = {u: dict(nb) for u, nb in new_graph.items()}
        members = dict(new_members)
    part = {}
    for i, (c, ms) in enumerate(sorted(members.items(), key=lambda kv: (-len(kv[1]), str(kv[0])))):
        for x in ms:
            part[x] = i + 1
    # modularity on the original graph
    k = {u: sum(nb.values()) for u, nb in adj.items()}
    m2 = sum(k.values())
    q = 0.0
    if m2:
        intra = collections.defaultdict(float)
        totc = collections.defaultdict(float)
        for u, nb in adj.items():
            totc[part[u]] += k[u]
            for v, w in nb.items():
                if part[u] == part[v]:
                    intra[part[u]] += w
        q = sum(intra[c] / m2 - (totc[c] / m2) ** 2 for c in totc)
    return part, q


community = {}
if len(E):
    adj = collections.defaultdict(dict)
    for s_, t_ in zip(E['source_app_id'], E['target_app_id']):
        adj[s_][t_] = 1.0
        adj[t_][s_] = 1.0
    community, modularity = louvain(adj)
    E['source_community'] = E['source_app_id'].map(community)
    E['target_community'] = E['target_app_id'].map(community)
    STATS['similar_modularity'] = round(modularity, 3)
T['similar_community'] = T['app_id'].map(community)

# in-degree tables
if len(E):
    Ec = E[E['rank'].notna()]
    g_all = Ec.groupby('target_app_id')
    indeg = pd.DataFrame({
        'in_degree_all_sources': g_all['source_app_id'].nunique(),
        'in_degree_top80_sources': Ec[Ec['source_in_top80']].groupby('target_app_id')['source_app_id'].nunique(),
        'in_degree_other_developers': Ec[~Ec['same_developer']].groupby('target_app_id')['source_app_id'].nunique(),
        'rail_in_degree': E[E['on_listing_rail']].groupby('target_app_id')['source_app_id'].nunique(),
        'mean_rank': g_all['rank'].mean().round(1),
        'source_segments': g_all['source_segment'].agg(lambda x: '; '.join(f'{SEG_SHORT[k]} {v}' for k, v in collections.Counter(x).most_common())),
    }).fillna({'in_degree_top80_sources': 0, 'in_degree_other_developers': 0, 'rail_in_degree': 0}).reset_index()
    for c in ('in_degree_top80_sources', 'in_degree_other_developers', 'rail_in_degree'):
        indeg[c] = indeg[c].astype(int)
    indeg['title'] = [title_of.get(a) or node_title.get(a) for a in indeg['target_app_id']]
    indeg['developer'] = [dev_name_of.get(a) or node_dev.get(a) for a in indeg['target_app_id']]
    indeg['in_app_set'] = indeg['target_app_id'].isin(SET)
    indeg['segment'] = [seg_of.get(t) or (master[t]['segment'] if t in master and master[t].get('segment') else 'not_in_first_wave_dataset') for t in indeg['target_app_id']]
    indeg['max_installs'] = [master[t]['max_installs'] if t in master and master[t].get('max_installs') != '' else None for t in indeg['target_app_id']]
    indeg['community'] = indeg['target_app_id'].map(community)
    indeg = indeg.sort_values(['in_degree_all_sources', 'in_degree_top80_sources', 'rail_in_degree'], ascending=False).reset_index(drop=True)
    T = T.merge(indeg[['target_app_id', 'in_degree_all_sources', 'in_degree_top80_sources', 'in_degree_other_developers', 'rail_in_degree']]
                .rename(columns={'target_app_id': 'app_id', 'in_degree_all_sources': 'similar_in_degree_all', 'in_degree_top80_sources': 'similar_in_degree_top80',
                                 'in_degree_other_developers': 'similar_in_degree_other_devs', 'rail_in_degree': 'similar_rail_in_degree'}), on='app_id', how='left')
    for c in ('similar_in_degree_all', 'similar_in_degree_top80', 'similar_in_degree_other_devs', 'similar_rail_in_degree'):
        T[c] = T[c].fillna(0).astype(int)
    out_n = Ec.groupby('source_app_id')['target_app_id'].nunique()
    T['similar_out_n'] = T['app_id'].map(out_n).fillna(0).astype(int)
    T['similar_out_in_set_n'] = T['app_id'].map(Ec[Ec['target_in_set']].groupby('source_app_id')['target_app_id'].nunique()).fillna(0).astype(int)
    T['similar_out_same_dev_n'] = T['app_id'].map(Ec[Ec['same_developer']].groupby('source_app_id')['target_app_id'].nunique()).fillna(0).astype(int)

# ------------------------------------------------------------------------------------------------------------
# 8. Write the main datasets
# ------------------------------------------------------------------------------------------------------------
front = ['app_id', 'title', 'developer', 'developer_country', 'publisher_type', 'segment', 'subsegment', 'tier', 'selection_basis',
         'installs_rank_in_set', 'in_top80', 'high_volume_publisher', 'store_url']
T = T[front + [c for c in T.columns if c not in front]]
write_csv('gp_listing_teardown.csv', T)
DS = pd.DataFrame(ds_long)
DS['publisher_type'] = DS['app_id'].map(PTYPE)
write_csv('gp_data_safety.csv', DS, ['app_id', 'title', 'segment', 'publisher_type', 'record_type', 'category', 'data_type', 'optional', 'purposes'])
PM = pd.DataFrame(perm_long)
PM['publisher_type'] = PM['app_id'].map(PTYPE)
write_csv('gp_permissions.csv', PM, ['app_id', 'title', 'segment', 'publisher_type', 'play_group', 'permission', 'sensitive_class'])
if len(E):
    write_csv('gp_similar_edges.csv', E.sort_values(['source_app_id', 'rank', 'rail_rank']),
              ['source_app_id', 'source_title', 'source_segment', 'source_in_top80', 'rank', 'on_listing_rail', 'rail_rank', 'target_app_id',
               'target_title', 'target_developer', 'target_segment', 'target_in_set', 'same_developer', 'target_title_class', 'target_max_installs',
               'target_score', 'source_community', 'target_community'])
    write_csv('gp_similar_indegree.csv', indeg, ['target_app_id', 'title', 'developer', 'segment', 'in_app_set', 'max_installs', 'in_degree_all_sources',
                                                 'in_degree_top80_sources', 'in_degree_other_developers', 'rail_in_degree', 'mean_rank', 'source_segments', 'community'])
write_csv('gp_developer_portfolios.csv', D)
write_csv('gp_developer_portfolio_apps.csv', DA, ['developer', 'developer_id', 'app_id', 'title', 'on_developer_page', 'page_rank', 'in_app_set', 'listing_source',
                                                  'detail_storefront', 'genre_id', 'max_installs', 'installs_bucket', 'ratings', 'score', 'free', 'offers_iap', 'ad_supported',
                                                  'released_date', 'updated_date', 'segment_first_wave'])

# ------------------------------------------------------------------------------------------------------------
# 9. Summary tables
# ------------------------------------------------------------------------------------------------------------
GROUPS = [(s, T[T['segment'] == s]) for s in SEGS] + [('ALL', T)]
PT_ORDER = ['single_app_specialist', 'small_portfolio_specialist', 'multi_app_publisher', 'brand_or_creator', 'high_volume_studio',
            'gym_operator_or_aggregator', 'b2b_software_vendor']
PGROUPS = [(p, T[T['publisher_type'] == p]) for p in PT_ORDER] + [('ALL', T)]


def share(df, col):
    d = df[df[col].notna()] if col in df else df.iloc[0:0]
    return pct(int(d[col].astype(bool).sum()), len(d))


def summarise_flags(groups, cols, label):
    out = []
    for c in cols:
        row = {label: c}
        for name, df in groups:
            row[name] = share(df, c)
        out.append(row)
    return pd.DataFrame(out)


# --- data safety
ok_ds = T[T['ds_status'] == 'ok']
G_DS = [(s, ok_ds[ok_ds['segment'] == s]) for s in SEGS] + [('ALL', ok_ds)]
PG_DS = [(p, ok_ds[ok_ds['publisher_type'] == p]) for p in PT_ORDER] + [('ALL', ok_ds)]
ds_cols = (['ds_col_any', 'ds_declares_no_collection'] + [f'ds_col_{DS_SLUG[c]}' for c in DS_CATS] +
           ['ds_shr_any', 'ds_declares_no_sharing'] + [f'ds_shr_{DS_SLUG[c]}' for c in DS_CATS] +
           ['ds_col_purpose_advertising_or_marketi', 'ds_shr_purpose_advertising_or_marketi', 'ds_col_purpose_personalization', 'ds_col_purpose_analytics',
            'ds_col_t_fitness_info', 'ds_col_t_health_info', 'ds_col_t_precise_location', 'ds_col_t_approx_location', 'ds_col_t_email', 'ds_col_t_name',
            'ds_col_t_user_ids', 'ds_col_t_phone', 'ds_col_t_purchase_history', 'ds_col_t_photos', 'ds_col_t_contacts_list', 'ds_col_t_sexual_orientation',
            'ds_shr_t_fitness_info', 'ds_shr_t_health_info', 'ds_shr_t_precise_location', 'ds_shr_t_email', 'ds_shr_t_user_ids', 'ds_shr_t_purchase_history',
            'ds_encrypted_in_transit', 'ds_not_encrypted', 'ds_deletion_request', 'ds_cannot_delete', 'ds_independent_review', 'ds_families_policy',
            'ds_security_section'])
ds_cols = [c for c in ds_cols if c in T.columns]
ds_seg = summarise_flags(G_DS, ds_cols, 'metric_share_of_apps_pct')
extra = []
for metric, col in (('median data types collected', 'ds_col_types_n'), ('median categories collected', 'ds_col_categories_n'),
                    ('median data types shared', 'ds_shr_types_n'), ('median categories shared', 'ds_shr_categories_n'),
                    ('mean data types collected', 'ds_col_types_n'), ('mean data types shared', 'ds_shr_types_n')):
    row = {'metric_share_of_apps_pct': metric}
    for name, df in G_DS:
        row[name] = (round(df[col].mean(), 1) if metric.startswith('mean') else med(list(df[col]), 1)) if len(df) else None
    extra.append(row)
row = {'metric_share_of_apps_pct': 'n apps with data safety page'}
for name, df in G_DS:
    row[name] = len(df)
ds_seg = pd.concat([pd.DataFrame([row]), ds_seg, pd.DataFrame(extra)], ignore_index=True)
write_csv('gp_data_safety_by_segment.csv', ds_seg)
ds_pt = summarise_flags(PG_DS, ds_cols, 'metric_share_of_apps_pct')
extra = []
for metric, col in (('median data types collected', 'ds_col_types_n'), ('median data types shared', 'ds_shr_types_n')):
    row = {'metric_share_of_apps_pct': metric}
    for name, df in PG_DS:
        row[name] = med(list(df[col]), 1) if len(df) else None
    extra.append(row)
row = {'metric_share_of_apps_pct': 'n apps with data safety page'}
for name, df in PG_DS:
    row[name] = len(df)
ds_pt = pd.concat([pd.DataFrame([row]), ds_pt, pd.DataFrame(extra)], ignore_index=True)
write_csv('gp_data_safety_by_publisher_type.csv', ds_pt)
# data types ranked
if len(DS):
    dtypes = (DS[DS['record_type'].isin(['collected', 'shared'])].groupby(['record_type', 'category', 'data_type'])['app_id'].nunique()
              .unstack(0).fillna(0).astype(int).reset_index())
    for c in ('collected', 'shared'):
        if c not in dtypes:
            dtypes[c] = 0
    dtypes['collected_pct_of_apps'] = (100 * dtypes['collected'] / len(ok_ds)).round(1)
    dtypes['shared_pct_of_apps'] = (100 * dtypes['shared'] / len(ok_ds)).round(1)
    opt = DS[DS['record_type'] == 'collected'].groupby(['category', 'data_type'])['optional'].agg(lambda x: round(100 * sum(bool(v) for v in x) / len(x), 1))
    dtypes['collected_optional_pct'] = [opt.get((c, d)) for c, d in zip(dtypes['category'], dtypes['data_type'])]
    write_csv('gp_data_safety_data_types.csv', dtypes.sort_values('collected', ascending=False))
    pur = []
    for direction in ('collected', 'shared'):
        sub = DS[DS['record_type'] == direction]
        for p in DS_PURPOSES:
            apps = sub[sub['purposes'].str.contains(re.escape(p), na=False)]['app_id'].nunique()
            pur.append({'direction': direction, 'purpose': p, 'apps': apps, 'pct_of_apps': pct(apps, len(ok_ds))})
    write_csv('gp_data_safety_purposes.csv', pur)

# --- permissions
ok_pm = T[T['perm_status'] == 'ok']
G_PM = [(s, ok_pm[ok_pm['segment'] == s]) for s in SEGS] + [('ALL', ok_pm)]
perm_cols = ['perm_location_any'] + [f'perm_{k}' for k in PERM_CLASSES]
pm_seg = summarise_flags(G_PM, perm_cols, 'permission_class_share_of_apps_pct')
extra = []
for metric, col in (('median permission labels', 'perm_labels_n'), ('median sensitive classes (of 11)', 'perm_sensitive_classes_n')):
    row = {'permission_class_share_of_apps_pct': metric}
    for name, df in G_PM:
        row[name] = med(list(df[col]), 1) if len(df) else None
    extra.append(row)
row = {'permission_class_share_of_apps_pct': 'n apps with permission list'}
for name, df in G_PM:
    row[name] = len(df)
write_csv('gp_permissions_by_segment.csv', pd.concat([pd.DataFrame([row]), pm_seg, pd.DataFrame(extra)], ignore_index=True))
if len(PM):
    lab = PM.groupby(['play_group', 'permission', 'sensitive_class'])['app_id'].nunique().reset_index(name='apps')
    lab['pct_of_apps'] = (100 * lab['apps'] / len(ok_pm)).round(1)
    write_csv('gp_permission_labels.csv', lab.sort_values('apps', ascending=False))

# --- monetisation
mon = []
for name, df in GROUPS:
    iap = df[df['offers_iap'] & df['iap_max'].notna()]
    mon.append({
        'segment': name, 'apps': len(df), 'free_pct': share(df, 'free'), 'paid_upfront_n': int((~df['free']).sum()),
        'offers_iap_pct': share(df, 'offers_iap'), 'ad_supported_pct': share(df, 'ad_supported'),
        'free_iap_no_ads_pct': pct(int((df['monetization_model'] == 'free_iap_no_ads').sum()), len(df)),
        'free_iap_and_ads_pct': pct(int((df['monetization_model'] == 'free_iap_and_ads').sum()), len(df)),
        'free_ads_no_iap_pct': pct(int((df['monetization_model'] == 'free_ads_no_iap').sum()), len(df)),
        'free_no_iap_no_ads_pct': pct(int((df['monetization_model'] == 'free_no_iap_no_ads').sum()), len(df)),
        'iap_apps_with_range': len(iap),
        'iap_min_median_usd': med(list(iap['iap_min'])), 'iap_max_median_usd': med(list(iap['iap_max'])),
        'iap_max_p25_usd': round(float(iap['iap_max'].quantile(0.25)), 2) if len(iap) else None,
        'iap_max_p75_usd': round(float(iap['iap_max'].quantile(0.75)), 2) if len(iap) else None,
        'iap_max_highest_usd': float(iap['iap_max'].max()) if len(iap) else None,
        'iap_max_ge_100_pct': pct(int((iap['iap_max'] >= 100).sum()), len(iap)),
        'iap_max_ge_200_pct': pct(int((iap['iap_max'] >= 200).sum()), len(iap)),
        'iap_min_le_2_pct': pct(int((iap['iap_min'] <= 2).sum()), len(iap)),
    })
write_csv('gp_monetization_by_segment.csv', mon)
ceil = T[T['iap_max'].notna()].sort_values(['iap_max', 'max_installs'], ascending=False)[
    ['app_id', 'title', 'developer', 'segment', 'publisher_type', 'max_installs', 'iap_range', 'iap_min', 'iap_max', 'ad_supported', 'score']]
write_csv('gp_iap_ceilings.csv', ceil)
monp = []
for name, df in PGROUPS:
    iap = df[df['offers_iap'] & df['iap_max'].notna()]
    monp.append({'publisher_type': name, 'apps': len(df), 'offers_iap_pct': share(df, 'offers_iap'), 'ad_supported_pct': share(df, 'ad_supported'),
                 'iap_max_median_usd': med(list(iap['iap_max'])), 'median_max_installs': med(list(df['max_installs']), 0),
                 'median_score': med(list(df['score']), 2), 'median_days_since_update': med(list(df['days_since_update']), 0),
                 'median_data_types_collected': med(list(df.loc[df['ds_status'] == 'ok', 'ds_col_types_n']), 1),
                 'median_permission_labels': med(list(df.loc[df['perm_status'] == 'ok', 'perm_labels_n']), 1)})
write_csv('gp_summary_by_publisher_type.csv', monp)

# --- recency and age
rec = []
for name, df in GROUPS:
    d = df[df['days_since_update'].notna()]
    rec.append({
        'segment': name, 'apps': len(df), 'median_days_since_update': med(list(d['days_since_update']), 0),
        'p75_days_since_update': round(float(d['days_since_update'].quantile(0.75)), 0) if len(d) else None,
        'max_days_since_update': int(d['days_since_update'].max()) if len(d) else None,
        'updated_30d_pct': share(df, 'updated_within_30d'), 'updated_90d_pct': share(df, 'updated_within_90d'),
        'updated_365d_pct': share(df, 'updated_within_365d'), 'not_updated_365d_n': int((~df['updated_within_365d']).sum()),
        'median_age_years': med(list(df['age_years']), 1), 'release_date_missing_n': int(df['release_year'].isna().sum()),
        'released_2015_or_earlier_pct': pct(int((df['release_year'] <= 2015).sum()), int(df['release_year'].notna().sum())),
        'released_2016_2019_pct': pct(int(df['release_year'].between(2016, 2019).sum()), int(df['release_year'].notna().sum())),
        'released_2020_2022_pct': pct(int(df['release_year'].between(2020, 2022).sum()), int(df['release_year'].notna().sum())),
        'released_2023_2024_pct': pct(int(df['release_year'].between(2023, 2024).sum()), int(df['release_year'].notna().sum())),
        'released_2025_2026_pct': pct(int((df['release_year'] >= 2025).sum()), int(df['release_year'].notna().sum())),
    })
write_csv('gp_recency_by_segment.csv', rec)
coh = (T.assign(release_year=T['release_year'].fillna(0).astype(int)).groupby(['release_year', 'segment']).size().unstack(fill_value=0)
       .reindex(columns=SEGS, fill_value=0))
coh['ALL'] = coh.sum(axis=1)
coh = coh.reset_index()
coh['release_year'] = coh['release_year'].replace(0, 'not shown')
coh_meta = T.groupby(T['release_year'].fillna(0).astype(int)).agg(median_max_installs=('max_installs', 'median'), median_score=('score', 'median'),
                                                                median_days_since_update=('days_since_update', 'median')).reset_index()
coh['median_max_installs'] = list(coh_meta['median_max_installs'].round(0))
coh['median_score'] = list(coh_meta['median_score'].round(2))
coh['median_days_since_update'] = list(coh_meta['median_days_since_update'].round(0))
write_csv('gp_release_cohorts.csv', coh)
rc_cols = ['rc_empty', 'rc_generic_only', 'rc_names_a_change', 'rc_other_text'] + list(RC_THEMES)
rc = summarise_flags(GROUPS, rc_cols, 'recent_changes_theme_share_of_apps_pct')
row = {'recent_changes_theme_share_of_apps_pct': 'median length (chars)'}
for name, df in GROUPS:
    row[name] = med(list(df['rc_len']), 0)
write_csv('gp_recent_changes_themes.csv', pd.concat([rc, pd.DataFrame([row])], ignore_index=True))

# --- ratings
rat = []
for name, df in GROUPS:
    d = df[df['share_1star'].notna()]
    tot_h = [d[f'hist_{i}'].sum() for i in range(1, 6)]
    rat.append({
        'segment': name, 'apps': len(df), 'apps_with_histogram': len(d), 'median_score': med(list(df['score']), 2),
        'median_share_1star_pct': round(100 * d['share_1star'].median(), 1) if len(d) else None,
        'p75_share_1star_pct': round(100 * d['share_1star'].quantile(0.75), 1) if len(d) else None,
        'max_share_1star_pct': round(100 * d['share_1star'].max(), 1) if len(d) else None,
        'median_share_5star_pct': round(100 * d['share_5star'].median(), 1) if len(d) else None,
        'median_share_1_2star_pct': round(100 * d['share_1_2star'].median(), 1) if len(d) else None,
        'apps_1star_ge_10pct_pct': pct(int((d['share_1star'] >= 0.10).sum()), len(d)),
        'apps_1star_ge_20pct_n': int((d['share_1star'] >= 0.20).sum()),
        'pooled_share_1star_pct': round(100 * tot_h[0] / sum(tot_h), 1) if sum(tot_h) else None,
        'pooled_share_5star_pct': round(100 * tot_h[4] / sum(tot_h), 1) if sum(tot_h) else None,
        'median_one_star_share_of_non5_pct': round(100 * d['one_star_share_of_non5'].median(), 1) if len(d) else None,
        'median_ratings_per_100_installs': med(list(df['ratings_per_100_installs']), 2),
        'p25_ratings_per_100_installs': round(float(df['ratings_per_100_installs'].quantile(0.25)), 2) if df['ratings_per_100_installs'].notna().any() else None,
        'p75_ratings_per_100_installs': round(float(df['ratings_per_100_installs'].quantile(0.75)), 2) if df['ratings_per_100_installs'].notna().any() else None,
        'median_reviews_per_100_ratings': med(list(df['reviews_per_100_ratings']), 1),
        'median_ratings': med(list(df['ratings']), 0),
    })
write_csv('gp_ratings_by_segment.csv', rat)

# --- listing text
txt = []
for name, df in GROUPS:
    txt.append({
        'segment': name, 'apps': len(df), 'title_len_median': med(list(df['title_len']), 0), 'title_len_ge_28_pct': pct(int((df['title_len'] >= 28).sum()), len(df)),
        'title_words_median': med(list(df['title_words']), 0), 'title_generic_only_pct': share(df, 'title_generic_only'),
        'title_with_separator_pct': pct(int((df['title_separator'] != 'none').sum()), len(df)),
        'title_colon_pct': pct(int((df['title_separator'] == 'colon').sum()), len(df)),
        'title_hyphen_pct': pct(int(df['title_separator'].isin(['hyphen', 'dash']).sum()), len(df)),
        **{f'title_kw_{k}_pct': share(df, f'title_kw_{k}') for k in ('gym', 'workout', 'tracker', 'log', 'planner', 'plan', 'fitness', 'ai', 'home', 'coach', 'trainer', 'strength', 'women')},
        'summary_len_median': med(list(df['summary_len']), 0), 'summary_near_limit_pct': share(df, 'sum_near_limit'), 'summary_short_pct': share(df, 'sum_short'),
        'description_words_median': med(list(df['description_words']), 0),
        'screenshots_total_median': med(list(df['screenshots_total']), 0),
        'screenshots_phone_like_median': med(list(df['screenshots_phone_like']), 0),
        'phone_like_8_pct': pct(int((df['screenshots_phone_like'] >= 8).sum()), int(df['screenshots_phone_like'].notna().sum())),
        'phone_like_le_4_pct': pct(int((df['screenshots_phone_like'] <= 4).sum()), int(df['screenshots_phone_like'].notna().sum())),
        'has_tablet_like_pct': pct(int((df['screenshots_tablet_like'] > 0).sum()), int(df['screenshots_tablet_like'].notna().sum())),
        'has_square_watch_pct': pct(int((df['screenshots_square_watch'] > 0).sum()), int(df['screenshots_square_watch'].notna().sum())),
        'has_video_pct': share(df, 'has_video'),
    })
write_csv('gp_listing_text_by_segment.csv', txt)
form = (T.groupby(['summary_formula', 'segment']).size().unstack(fill_value=0).reindex(columns=SEGS, fill_value=0))
form['ALL'] = form.sum(axis=1)
form = form.sort_values('ALL', ascending=False).reset_index()
write_csv('gp_summary_formulas.csv', form)
sum_flags = [c for c in T.columns if c.startswith('sum_') and c != 'sum_function_word_share']
write_csv('gp_summary_features_by_segment.csv', summarise_flags(GROUPS, sum_flags, 'summary_feature_share_of_apps_pct'))
vocab = collections.defaultdict(collections.Counter)
bigr = collections.defaultdict(collections.Counter)
for _, r_ in T.iterrows():
    toks = title_tokens(r_['title'])
    for w in set(toks):
        vocab[w][r_['segment']] += 1
        vocab[w]['ALL'] += 1
    for a_, b_ in set(zip(toks, toks[1:])):
        bigr[f'{a_} {b_}'][r_['segment']] += 1
        bigr[f'{a_} {b_}']['ALL'] += 1
vrows = [{'token': w, 'type': 'word', 'generic_keyword': w in GENERIC, **{s: c.get(s, 0) for s in SEGS + ['ALL']}} for w, c in vocab.items() if c['ALL'] >= 2]
vrows += [{'token': w, 'type': 'bigram', 'generic_keyword': '', **{s: c.get(s, 0) for s in SEGS + ['ALL']}} for w, c in bigr.items() if c['ALL'] >= 3]
write_csv('gp_title_vocabulary.csv', pd.DataFrame(vrows).sort_values(['type', 'ALL'], ascending=[False, False]))

# --- similar graph summaries
if len(E):
    Ec = E[E['rank'].notna()]
    seg_cols = SEGS + ['wearable_platform_equipment', 'nutrition_adjacent', 'other_fitness', 'out_of_scope', 'not_in_first_wave_dataset']
    mat = []
    for label, sub in (('all 173 sources', Ec), ('80 largest sources', Ec[Ec['source_in_top80']])):
        for s in SEGS:
            d = sub[sub['source_segment'] == s]
            row = {'sources': label, 'source_segment': s, 'source_apps': d['source_app_id'].nunique(), 'links': len(d)}
            for c in seg_cols:
                row[f'to_{c}_pct'] = pct(int((d['target_segment'] == c).sum()), len(d))
            row['to_same_segment_pct'] = pct(int((d['target_segment'] == s).sum()), len(d))
            row['to_app_set_pct'] = pct(int(d['target_in_set'].sum()), len(d))
            row['same_developer_pct'] = pct(int(d['same_developer'].sum()), len(d))
            mat.append(row)
    write_csv('gp_similar_segment_matrix.csv', mat)
    comm_rows = []
    nodes = pd.DataFrame({'app_id': list(community), 'community': list(community.values())})
    nodes['in_set'] = nodes['app_id'].isin(SET)
    nodes['segment'] = [seg_of.get(a) or (master[a]['segment'] if a in master and master[a].get('segment') else 'not_in_first_wave_dataset') for a in nodes['app_id']]
    nodes['title'] = [title_of.get(a) or node_title.get(a) for a in nodes['app_id']]
    nodes['title_class'] = [title_class(t) for t in nodes['title']]
    indeg_map = dict(zip(indeg['target_app_id'], indeg['in_degree_all_sources']))
    nodes['in_degree'] = nodes['app_id'].map(indeg_map).fillna(0).astype(int)
    for c, grp in nodes.groupby('community'):
        setg = grp[grp['in_set']]
        topn = grp.sort_values('in_degree', ascending=False).head(12)
        comm_rows.append({
            'community': c, 'nodes': len(grp), 'set_apps': len(setg),
            'set_segment_mix': '; '.join(f'{SEG_SHORT[k]} {v}' for k, v in collections.Counter(setg['segment']).most_common()),
            'all_node_segment_mix': '; '.join(f'{k} {v}' for k, v in collections.Counter(grp['segment']).most_common(6)),
            'title_class_mix': '; '.join(f'{k} {v}' for k, v in collections.Counter(grp['title_class']).most_common(6)),
            'women_focus_titles_pct': pct(int((grp['title_class'] == 'women_focus').sum()), len(grp)),
            'top_nodes_by_in_degree': '; '.join(f"{t} ({d})" for t, d in zip(topn['title'], topn['in_degree'])),
            'set_apps_list': '; '.join(setg.sort_values('in_degree', ascending=False)['title'].head(40)),
        })
    write_csv('gp_similar_communities.csv', pd.DataFrame(comm_rows).sort_values('nodes', ascending=False))
    write_csv('gp_similar_nodes.csv', nodes.sort_values(['community', 'in_degree'], ascending=[True, False]),
              ['app_id', 'title', 'community', 'in_set', 'segment', 'title_class', 'in_degree'])

# --- developer countries
cty = []
for c, grp in T.groupby('developer_country'):
    devs = grp['developer'].nunique()
    cty.append({'developer_country': c or 'not shown', 'apps_in_set': len(grp), 'developers': devs, 'set_apps_max_installs': int(grp['max_installs'].sum()),
                'share_of_set_installs_pct': pct(int(grp['max_installs'].sum()), int(T['max_installs'].sum())),
                'segments': '; '.join(f'{SEG_SHORT[k]} {v}' for k, v in collections.Counter(grp['segment']).most_common())})
write_csv('gp_developer_countries.csv', pd.DataFrame(cty).sort_values('set_apps_max_installs', ascending=False))

# --- collection log
log_rows = []
lf = RAW / 'fetch_log.jsonl'
if lf.exists():
    for line in open(lf, encoding='utf-8'):
        try:
            x = json.loads(line)
        except ValueError:
            continue
        log_rows.append({'utc_time': x.get('t'), 'call': x.get('kind'), 'id': x.get('id'), 'status': x.get('status'), 'http_status': x.get('http_status'),
                         'items': x.get('n', x.get('cluster', x.get('collected')))})
write_csv('gp_listing_collection_log.csv', log_rows)

# ------------------------------------------------------------------------------------------------------------
# 10. Stats JSON (aggregates quoted in the notes)
# ------------------------------------------------------------------------------------------------------------
STATS['apps'] = len(T)
STATS['segment_counts'] = {s: int((T['segment'] == s).sum()) for s in SEGS}
STATS['publisher_type_counts'] = {p: int((T['publisher_type'] == p).sum()) for p in PT_ORDER}
STATS['call_status'] = {
    'datasafety': dict(collections.Counter(T['ds_status'])), 'permissions': dict(collections.Counter(T['perm_status'])),
    'similar': dict(collections.Counter(T['similar_status'])),
    'developer_pages': dict(collections.Counter(D['developer_page_status'])),
    'portfolio_listing_source': dict(collections.Counter(DA['listing_source'])),
}
if lf.exists() and log_rows:
    ts = [x['utc_time'] for x in log_rows if x['utc_time']]
    STATS['fetch_window_utc'] = [min(ts), max(ts)]
    STATS['fetch_calls'] = dict(collections.Counter(f"{x['call']}:{x['status']}" for x in log_rows))
STATS['snapshot_consistency'] = {
    'apps_with_second_view': int(T['snapshot2_max_installs'].notna().sum()),
    'installs_counter_changed': int(((T['snapshot2_max_installs'].notna()) & (T['snapshot2_max_installs'] != T['max_installs'])).sum()),
    'ratings_changed': int(((T['snapshot2_ratings'].notna()) & (T['snapshot2_ratings'] != T['ratings'])).sum()),
}
with open(OUT / 'gp_listing_stats.json', 'w', encoding='utf-8') as f:
    json.dump(STATS, f, indent=1, default=str)
print('teardown rows', len(T), '| data safety rows', len(DS), '| permission rows', len(PM), '| edges', len(E), '| developers', len(D), '| portfolio apps', len(DA))
print(json.dumps(STATS['call_status'], indent=1))
