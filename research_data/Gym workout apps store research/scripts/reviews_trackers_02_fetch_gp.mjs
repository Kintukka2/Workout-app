// reviews_trackers_02_fetch_gp.mjs — Google Play reviews for the strength-tracker app set (notes 14,
// data as of 11 December 2026).
//
// Source: google-play-scraper `reviews` (country us, lang en), sort NEWEST (target ~800 per app) and
// sort HELPFULNESS (target ~300 per app), 150 reviews per request, paginated with the store's own token.
// gp_plan.newest_extended in reviews_trackers_apps.json (or --extend appId=N,...) deepens the NEWEST series for
// named high-volume apps so that their 90-day / 12-month windows are covered.
//
// Privacy: reviewer display names and avatars are dropped BEFORE anything is written to disk (cache
// included). The store's review id is replaced by a 12-hex SHA-1 prefix (used only to de-duplicate the two
// sort orders). Developer replies often greet the reviewer by name ("Hi Alex, ..."): the reviewer's name
// tokens are redacted from the greeting part of the reply (whole words only), any capitalised name directly
// after a greeting is redacted too (display names change), and the full display name is redacted anywhere
// in the reply or review (whole words only). E-mail addresses are replaced by "[email]".
// (A first run on 11 Dec 2026 replaced display names without word boundaries and damaged 28 texts; the
// whole Google Play harvest was therefore repeated once with the corrected scrubber.)
//
// Politeness: one connection, one request per ~1.3 s (global gate in gp_common.mjs), exponential back-off
// (60 s base on 403/429), every page cached under RAW so a rerun never refetches.
//
// Usage (from a scratch folder, never inside the repo):
//   GP_RAW_DIR=<raw>/gp GP_MIN_GAP_MS=1300 node reviews_trackers_02_fetch_gp.mjs
//   ... node reviews_trackers_02_fetch_gp.mjs --extend com.hevy=2400,club.symmetry.application=2400

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.env.GP_RAW_DIR ||= '/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_trackers/gp';
process.env.GP_MIN_GAP_MS ||= '1300';
const { loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson, log, sleep, RAW_DIR, appendFetchLog, httpStats } =
  await import('./gp_common.mjs');

const here = path.dirname(fileURLToPath(import.meta.url));
const CFG = JSON.parse(fs.readFileSync(path.join(here, 'reviews_trackers_apps.json'), 'utf8'));
const PLAN = CFG.gp_plan;
const PAGE = 150;

const extend = { ...(PLAN.newest_extended || {}) };   // deeper newest series for high-volume apps (config), overridable with --extend
const ix = process.argv.indexOf('--extend');
if (ix > -1 && process.argv[ix + 1]) {
  for (const kv of process.argv[ix + 1].split(',')) { const [k, v] = kv.split('='); extend[k] = Number(v); }
}

const gplay = await loadGplay();
const SORTS = { newest: gplay.sort.NEWEST, helpful: gplay.sort.HELPFULNESS };

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Whole-word match helper (letters / digits on either side block the match), so that a short display
// name can never be cut out of the middle of a word.
const whole = (s, flags) => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(s)}(?=$|[^\\p{L}\\p{N}])`, flags);

// Greeting + capitalised name at the very start of a developer reply ("Hi Greg - ...", "Thanks, Ana!").
// Needed because the reviewer's display name may have changed (or been anonymised to "A Google user")
// since the developer wrote the reply, so the current display name does not always match.
const NAME_TOKEN = "[A-Z\\u00C0-\\u00DE]\\p{L}*(?:['’.-]\\p{L}+)*";
const GREETING = new RegExp(
  '^(\\s*(?:[Hh]i|[Hh]ello|[Hh]ey|[Hh]iya|[Dd]ear|[Hh]ola|[Gg]reetings|[Tt]hanks|[Tt]hank you|[Tt]hank u|[Tt]hx|[Mm]any thanks|[Ss]orry|[Aa]pologies|[Cc]heers|[Ww]elcome)' +
  '(?:\\s+(?:so much|very much|a lot|again|a ton|kindly))?[,\\s]*)' +
  `(${NAME_TOKEN}(?:\\s+${NAME_TOKEN}){0,2})(?=[\\s,!.:;)-]|$)`, 'u');
const GREETING_STOP = new Set(('there and again all everyone everybody friend friends mate buddy team sir madam lifter user thanks thank sorry we i it our the this ' +
  'that yes no unfortunately glad great happy please you your for so very much a as if in on to hevy strong jefit liftoff lyfta repcount setgraph boostcamp ' +
  'stronglifts fitnotes symmetry alpha strengthlog macrofactor gym stronger google android apple ios premium pro could can what which when how have has is are ' +
  "was did do just its it's that's there's i'm we're we've i've would will currently at by from with not sounds love loved appreciate wow awesome well ok okay " +
  'oh hmm hm sure absolutely definitely also any some good nice cool perfect amazing fantastic here now today hello hi hey five star stars while since after ' +
  "before once but an of my let lets let's understood noted got being hearing hear wish may might most many more each every wear health play store workout " +
  'workouts reviews review feedback really truly honestly actually indeed certainly totally hopefully luckily sadly although though however regarding about per ' +
  'agradecemos muchas gracias le nos lamentamos estimado estimada obrigado obrigada danke merci').split(' '));

function scrub(text, userName, isReply) {
  if (text == null) return null;
  let t = String(text).replace(EMAIL, '[email]');
  const name = (userName || '').trim();
  if (name && name.toLowerCase() !== 'a google user') {
    const toks = name.split(/\s+/).filter(Boolean);
    // full display name, whole words only: any case when it has 2+ words; exact case when it is a single word of 4+ letters
    if (toks.length >= 2) t = t.replace(whole(name, 'giu'), '$1[name]');
    else if (name.length >= 4) t = t.replace(whole(name, 'gu'), '$1[name]');
    if (isReply) {
      // greeting zone: first 80 characters of the reply — each name token, whole words only
      let h = t.slice(0, 80);
      for (const tok of toks.filter((x) => x.length >= 2 && !GREETING_STOP.has(x.toLowerCase()))) h = h.replace(whole(tok, 'giu'), '$1[name]');
      t = h + t.slice(80);
    }
  }
  if (isReply) {
    const m = GREETING.exec(t);
    if (m && !m[2].includes('[') && !GREETING_STOP.has(m[2].split(/\s+/)[0].toLowerCase().replace(/[.,]/g, ''))) {
      t = t.slice(0, m[1].length) + '[name]' + t.slice(m[1].length + m[2].length);
    }
  }
  return t;
}

function strip(r) {
  return {
    rid: crypto.createHash('sha1').update('gp:' + r.id).digest('hex').slice(0, 12),
    score: r.score,
    date: r.date,
    version: r.version || null,
    text: scrub(r.text, r.userName, false),
    thumbs_up: r.thumbsUp ?? null,
    reply_text: scrub(r.replyText, r.userName, true),
    reply_date: r.replyDate || null,
    criterias: (r.criterias || []).filter((c) => c && c.criteria)
  };
}

const cacheFile = (appId, sortName) => path.join(RAW_DIR, `${appId}__${sortName}.json`);

async function fetchSeries(app, sortName, target) {
  const file = cacheFile(app.gp_id, sortName);
  const state = readJson(file) || { meta: { app: app.app, app_id: app.gp_id, sort: sortName, country: PLAN.country, lang: PLAN.lang, pages: [] }, reviews: [], next_token: null, exhausted: false };
  while (state.reviews.length < target && !state.exhausted) {
    const token = state.next_token;
    const started = new Date().toISOString();
    const capture = {};
    const res = await withRetry(`${app.gp_id} ${sortName} page ${state.meta.pages.length + 1}`, () =>
      gplay.reviews({ appId: app.gp_id, sort: SORTS[sortName], num: PAGE, paginate: true, nextPaginationToken: token,
        country: PLAN.country, lang: PLAN.lang, requestOptions: requestOptions(capture) }),
    { retries: 4, baseMs: 60000 });
    const got = (res.data || []).map(strip);
    const seen = new Set(state.reviews.map((r) => r.rid));
    const fresh = got.filter((r) => !seen.has(r.rid));
    state.reviews.push(...fresh);
    state.next_token = res.nextPaginationToken || null;
    state.meta.pages.push({ fetched_at: started, status: capture.status ?? null, returned: got.length, new: fresh.length });
    if (!state.next_token || got.length === 0 || fresh.length === 0) state.exhausted = true;
    writeJsonAtomic(file, state);
    appendFetchLog({ kind: 'gp_reviews', app_id: app.gp_id, sort: sortName, page: state.meta.pages.length, status: capture.status ?? null, returned: got.length });
    log(`  ${app.app} ${sortName} page ${state.meta.pages.length}: ${got.length} returned, ${fresh.length} new, total ${state.reviews.length}${state.exhausted ? ' (end of feed)' : ''}`);
  }
  return state.reviews.length;
}

const summary = [];
for (const app of CFG.apps) {
  if (!app.gp_id) continue;
  const nNew = await fetchSeries(app, 'newest', extend[app.gp_id] || PLAN.newest);
  summary.push([app.app, 'newest', nNew]);
}
for (const app of CFG.apps) {
  if (!app.gp_id) continue;
  const nHelp = await fetchSeries(app, 'helpful', PLAN.helpful);
  summary.push([app.app, 'helpful', nHelp]);
}
log(`done — ${httpStats.requests} HTTP requests`);
for (const row of summary) console.log(row.join('\t'));
await sleep(50);
