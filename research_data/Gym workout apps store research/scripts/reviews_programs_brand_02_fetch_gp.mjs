// Google Play review harvest for the program-led / creator-led / brand training app study
// (collection date 11 December 2026).
//
// For every app with a Play listing (reviews_programs_brand_apps.json): gplay.reviews, country us, lang en
//   * sort NEWEST      : pages of 150 until >= 800 reviews (6 pages = up to 900)
//   * sort HELPFULNESS : 2 pages (up to 300)
// plus gplay.app for the two apps that are not in android/gp_universe.csv (store-reported score / ratings).
//
// Politeness: every HTTP request goes through the global gate of gp_common.mjs (run with GP_MIN_GAP_MS=1000 =>
// 1 request per second, one connection), retries with exponential backoff, each page cached outside the repo.
// Privacy: userName, userImage and the review URL are removed BEFORE a page is written to the cache; reviewer
// first names in developer-reply greetings and e-mail addresses are masked as well.
//
// Run from a scratch folder:  GP_MIN_GAP_MS=1000 node <repo>/scripts/reviews_programs_brand_02_fetch_gp.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson, ensureDir, nowIso, log } from './gp_common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const RAW = process.env.REV_GP_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_programs_brand/gp';
const NEWEST_TARGET = 800;
const HELPFUL_PAGES = 2;
const PAGE = 150;
ensureDir(RAW);

const apps = JSON.parse(fs.readFileSync(path.join(here, 'reviews_programs_brand_apps.json'), 'utf8')).apps.filter((a) => a.gp_id);
const gplay = await loadGplay();
const SORTS = [['newest', gplay.sort.NEWEST], ['helpful', gplay.sort.HELPFULNESS]];
// Developer replies greet reviewers by first name and carry support e-mail addresses: remove both before caching
// (the Python corpus builder applies the full scrub again).
const NOT_NAME = new Set('Thank Thanks We Could Please Sorry Your This Our It If You Unfortunately Apologies Glad So That The There I As Team Everyone All Friend Member User Customer Welcome Congrats Hello Hi Hey Dear Valued'.split(' '));
function scrubReply(t) {
  if (!t) return t;
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g, '[email]');
  t = t.replace(/^(\s*(?:Hi|Hello|Hey|Hiya|Dear|Hallo|Hola)[ ,!-]*\s+)([A-Z][\w'’-]+)((?:\s[A-Z][\w'’-]+)?)(?=\W|$)/, (m, a, b, c) => (NOT_NAME.has(b) ? m : a + '[name]' + (NOT_NAME.has(c.trim()) ? c : '')));
  t = t.replace(/^(\s*)([A-Z][a-z'’-]{2,})(?=,\s)/, (m, a, b) => (NOT_NAME.has(b) ? m : a + '[name]'));
  return t;
}
const pageFile = (id, sortName, n) => path.join(RAW, `${id}__${sortName}__p${String(n).padStart(2, '0')}.json`);

let fetched = 0; let cached = 0;
for (const a of apps) {
  for (const [sortName, sort] of SORTS) {
    let token = null; let total = 0;
    for (let n = 1; n <= 12; n++) {
      if (sortName === 'newest' && total >= NEWEST_TARGET) break;
      if (sortName === 'helpful' && n > HELPFUL_PAGES) break;
      const file = pageFile(a.gp_id, sortName, n);
      let page = readJson(file);
      if (!page) {
        const res = await withRetry(`${a.gp_id} ${sortName} p${n}`, () => gplay.reviews({
          appId: a.gp_id, sort, num: PAGE, country: 'us', lang: 'en', paginate: true, nextPaginationToken: token, requestOptions: requestOptions()
        }), { retries: 4 });
        const data = (res.data || []).map((r) => ({
          id: r.id, date: r.date, score: r.score, text: r.text, replyDate: r.replyDate, replyText: scrubReply(r.replyText),
          version: r.version, thumbsUp: r.thumbsUp
        })); // userName, userImage, url deliberately not kept
        page = { _meta: { app: a.app, app_id: a.gp_id, sort: sortName, page: n, country: 'us', lang: 'en', fetched_at: nowIso() }, data, nextToken: res.nextPaginationToken || null };
        writeJsonAtomic(file, page);
        fetched++;
        log(`${a.app.padEnd(24)} ${sortName.padEnd(7)} p${n} -> ${data.length} reviews${page.nextToken ? '' : ' (end)'}`);
      } else cached++;
      total += page.data.length;
      token = page.nextToken;
      if (!token || page.data.length === 0) break;
    }
  }
}

// Store-reported listing figures for apps that are not in the Android universe file.
for (const id of ['com.peloton.draper', 'com.tonal.companion']) {
  const file = path.join(RAW, `app__${id}.json`);
  if (readJson(file)) continue;
  try {
    const d = await withRetry(`app ${id}`, () => gplay.app({ appId: id, country: 'us', lang: 'en', requestOptions: requestOptions() }), { retries: 3 });
    writeJsonAtomic(file, { _meta: { fetched_at: nowIso() }, appId: d.appId, title: d.title, developer: d.developer, score: d.score, ratings: d.ratings, reviews: d.reviews, histogram: d.histogram, installs: d.installs, maxInstalls: d.maxInstalls, released: d.released, updated: d.updated, version: d.version });
    log(`app ${id}: ${d.title} | ${d.developer} | score ${d.score} | ratings ${d.ratings} | installs ${d.maxInstalls}`);
  } catch (e) { log(`app ${id} failed: ${String(e.message).slice(0, 200)}`); }
}
log(`done: fetched ${fetched} pages, ${cached} from cache`);
