// reviews_massmarket_02_fetch_gp.mjs — fetch Google Play reviews (country us, lang en) for the mass-market
// workout apps in reviews_massmarket_roster.json.  Collection date 11 Dec 2026.
//
// Per app: 6 pages x 150 newest (sort NEWEST; "about 800", up to 900) and 2 pages x 150 most helpful
// (sort HELPFULNESS).  Kept per review: score, date, app version, thumbs-up count, title/text, developer reply
// text and date.  Reviewer name, avatar and the review URL are removed BEFORE a page is cached; the review id
// is replaced by a short hash that is used only to de-duplicate the two samples.  Reviewer names that the
// developer repeats in a reply greeting ("Hi <name>, ...") and e-mail addresses are blanked as well (see scrub()).
//
// Run from a scratch folder outside the repo:
//   node "<repo>/scripts/reviews_massmarket_02_fetch_gp.mjs" [app_key ...]
// Politeness: one request every ~1.1 s (single connection), exponential back-off, raw pages cached outside the
// repo (RAW_DIR) so a rerun never refetches.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.env.GP_MIN_GAP_MS = process.env.GP_MIN_GAP_MS || '1100';
const here = path.dirname(fileURLToPath(import.meta.url));
const { loadGplay, requestOptions, withRetry, log, sleep, httpStats } = await import(path.join(here, 'gp_common.mjs'));

const RAW_DIR = process.env.RM_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_massmarket';
const GP_DIR = path.join(RAW_DIR, 'gp');
const FETCH_LOG = path.join(RAW_DIR, 'fetch_log_gp.jsonl');
const PLAN = [
  { sortName: 'newest', pages: 6 },
  { sortName: 'helpful', pages: 2 }
];

const roster = JSON.parse(fs.readFileSync(path.join(here, 'reviews_massmarket_roster.json'), 'utf8')).apps;
const only = new Set(process.argv.slice(2));
const gplay = await loadGplay();
const SORT = { newest: gplay.sort.NEWEST, helpful: gplay.sort.HELPFULNESS };

const hashId = (id) => crypto.createHash('sha1').update(String(id)).digest('hex').slice(0, 16);
const pageFile = (appId, sortName, p) => path.join(GP_DIR, appId, `${sortName}_p${String(p).padStart(2, '0')}.json`);
const tokenFile = (appId, sortName, p) => path.join(GP_DIR, appId, `${sortName}_p${String(p).padStart(2, '0')}.token`);

// ---- personal-data removal (done in memory, before anything is written) -------------------------------
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const GENERIC_NAMES = new Set(['a google user', 'google user']);
const NOT_A_NAME = new Set(['there', 'team', 'friend', 'user', 'sir', 'madam', 'customer', 'valued', 'all', 'everyone', 'guest',
  'member', 'folks', 'buddy', 'mate', 'dear', 'again', 'and', 'thank', 'thanks', 'we', 'sorry', 'fitness', 'planet']);
const GREETING_RE = /^(\s*(?:Hi|Hello|Hey|Dear|Hiya|Greetings|Good (?:morning|day|afternoon|evening))[ ,]+)([\p{Lu}][\p{L}'’.-]*(?:\s+[\p{Lu}][\p{L}'’.-]*){0,2})(?=\s*[,!.:;])/u;

// Words that are common in support replies or in display names without being a person's name.  A display-name
// token on this list is blanked only inside the greeting zone; any other token is blanked wherever it occurs.
const COMMON_WORDS = new Set(`thank thanks you your for feedback review the app we are sorry please contact support team subscription
cancel refund google play store account email help issue experience hello dear best regards kind hope enjoy workout workouts
fitness plan free trial premium version update time day week month year love glad happy great good new more will can may any all
our with and not have this that from was were been has had but out get got use used user users customer service payment charge
charged price offer discount access feature features progress goal goals journey body weight loss muscle health healthy life way
work working make made need want like know see look find take give keep let try start stop back just only also very much many
some most other first last next each every one two three here there when what how why who which if so as at by in on of to up it
is be do go no yes ok hi hey mr mrs ms dr sir gym fit strong king queen mom dad big little real official star sun moon sky blue
red black white green gold game games gaming music channel video videos home man woman girl boy lady guy coach trainer pro plus
android apple iphone phone tablet watch`.split(/\s+/));
const VOCATIVE_OK = new Set(`google play apple android ios team support sir madam friend there user customer betterme justfit
madmuscles fitcoach gymverse fitify seven perigee leap welltech vgfit planet fitness premium pro please thanks thank sorry however
unfortunately also yes no ok okay well so and but etc regards sincerely cheers best`.split(/\s+/));

// Developer replies often address the reviewer by name ("Hi <first name>, ...", "... your subscription, <name>.").
// The reviewer's display name is available only here, so it is blanked here:
//   1. the full display name, anywhere in the reply;
//   2. every display-name token of 3+ letters, anywhere in the reply (tokens that are ordinary words: greeting zone only);
//   3. fallback for nicknames: capitalised word(s) right after a greeting word, and a single capitalised word used as a
//      vocative between a comma and the end of the clause (", <Name>." / ", <Name>!" / ", <Name>,").
// E-mail addresses are blanked in review text and reply alike.
function scrub(text, userName, isReply) {
  if (!text) return null;
  let out = String(text);
  if (isReply) {
    const name = String(userName || '').trim();
    if (name && !GENERIC_NAMES.has(name.toLowerCase())) {
      if (name.length >= 3) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, 'giu'), '[name]');
      const tokens = name.split(/[^\p{L}]+/u).filter((t) => t.length >= 2);
      let head = out.slice(0, 60);
      let tail = out.slice(60);
      for (const tok of tokens) {
        const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(tok)}(?![\\p{L}\\p{N}])`, 'giu');
        head = head.replace(re, '[name]');
        if (tok.length >= 3 && !COMMON_WORDS.has(tok.toLowerCase())) tail = tail.replace(re, '[name]');
      }
      out = head + tail;
    }
    out = out.replace(GREETING_RE, (m, g, nm) => (NOT_A_NAME.has(nm.split(/\s+/)[0].toLowerCase()) ? m : `${g}[name]`));
    out = out.replace(/(, )([\p{Lu}][\p{Ll}'’-]{2,})(?=[.!,](?:\s|$))/gu, (m, c, w) => (VOCATIVE_OK.has(w.toLowerCase()) || COMMON_WORDS.has(w.toLowerCase()) ? m : `${c}[name]`));
    out = out.replace(/^(\s*(?:Hi|Hello|Hey|Dear|Hiya)[ ,]+)([\p{Lu}][\p{Ll}'’-]+)(?=\s)/u, (m, g, w) => (NOT_A_NAME.has(w.toLowerCase()) || COMMON_WORDS.has(w.toLowerCase()) ? m : `${g}[name]`));
    out = out.replace(/(\[name\])(?:\s+\[name\])+/g, '$1');
  }
  return out.replace(EMAIL_RE, '[email]');
}

function slim(r) {
  return {
    rid: hashId(r.id),
    date: r.date || null,
    score: r.score ?? null,
    title: scrub(r.title, null, false),
    text: scrub(r.text, null, false),
    version: r.version || null,
    thumbsUp: r.thumbsUp ?? null,
    replyText: scrub(r.replyText, r.userName, true),
    replyDate: r.replyDate || null
  };
}

for (const a of roster) {
  if (!a.gp_id) continue;
  if (only.size && !only.has(a.key)) continue;
  const counts = {};
  for (const { sortName, pages } of PLAN) {
    let token = null;
    let n = 0;
    for (let p = 1; p <= pages; p++) {
      const file = pageFile(a.gp_id, sortName, p);
      if (fs.existsSync(file)) {
        const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
        n += cached.reviews.length;
        token = fs.existsSync(tokenFile(a.gp_id, sortName, p)) ? fs.readFileSync(tokenFile(a.gp_id, sortName, p), 'utf8') : null;
        if (!token) break;
        continue;
      }
      const started = new Date().toISOString();
      let res;
      try {
        res = await withRetry(`${a.gp_id} ${sortName} p${p}`, () => gplay.reviews({
          appId: a.gp_id, sort: SORT[sortName], num: 150, paginate: true, nextPaginationToken: token,
          country: 'us', lang: 'en', requestOptions: requestOptions()
        }), { retries: 4, baseMs: 5000 });
      } catch (e) {
        log(`FAILED ${a.gp_id} ${sortName} p${p}: ${String(e.message).slice(0, 200)}`);
        fs.appendFileSync(FETCH_LOG, JSON.stringify({ t: started, app: a.gp_id, sort: sortName, page: p, error: String(e.message).slice(0, 300) }) + '\n');
        break;
      }
      const reviews = (res.data || []).map(slim);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify({
        _meta: { app_id: a.gp_id, sort: sortName, page: p, country: 'us', lang: 'en', fetched_utc: started },
        reviews
      }));
      token = res.nextPaginationToken || null;
      if (token) fs.writeFileSync(tokenFile(a.gp_id, sortName, p), token);
      fs.appendFileSync(FETCH_LOG, JSON.stringify({ t: started, app: a.gp_id, sort: sortName, page: p, n: reviews.length, more: !!token }) + '\n');
      n += reviews.length;
      if (!token || reviews.length === 0) break;
    }
    counts[sortName] = n;
  }
  log(`${a.key.padEnd(28)} newest=${counts.newest} helpful=${counts.helpful} (http requests so far ${httpStats.requests})`);
  await sleep(300);
}
log(`done, ${httpStats.requests} HTTP requests this run`);
