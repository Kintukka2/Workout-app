// adjacent_gp_fetch.mjs — small Google Play top-up fetch for the "adjacent and niche corners" job
// (notes 23_niche_regional_adjacent.md; outputs in ../adjacent/).
//
// Fetches, politely and with a cache OUTSIDE the repo:
//   * app details (`app`) for package ids that are not in gp_apps_master.csv
//   * a short list of discovery searches (`search`, US storefront) for niche terms that were not among the
//     67 project keywords (e.g. "hyrox", "olympic weightlifting", "interval timer")
//
// Usage (run from a scratch folder, never from inside the repo's node_modules):
//   GP_MIN_GAP_MS=1200 node adjacent_gp_fetch.mjs apps  <ids.txt>      # one package id per line
//   GP_MIN_GAP_MS=1200 node adjacent_gp_fetch.mjs search <terms.txt>   # one search term per line
//
// Cache: $ADJ_RAW_DIR (default /tmp/claude-0/s/464126820108/scratchpad/raw/adjacent/gp). A cached response is
// never refetched. Developer contact fields (email, address, website, privacy URL) are dropped before the
// response is written; only the developer's country (last address line) is kept.

import fs from 'node:fs';
import path from 'node:path';
import { loadGplay, requestOptions, withRetry, log, ensureDir, writeJsonAtomic, readJson, slug, nowIso } from './gp_common.mjs';

const RAW = process.env.ADJ_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/adjacent/gp';
const mode = process.argv[2];
const listFile = process.argv[3];
if (!mode || !listFile) { console.error('usage: node adjacent_gp_fetch.mjs apps|search <list file>'); process.exit(2); }
const items = fs.readFileSync(listFile, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
const gplay = await loadGplay();

function slimApp(a) {
  const addr = String(a.developerAddress || a.developerLegalAddress || '').trim();
  const country = addr ? addr.split(/\n|,/).map((s) => s.trim()).filter(Boolean).pop() : '';
  const keep = ['appId', 'title', 'summary', 'description', 'installs', 'minInstalls', 'maxInstalls', 'score', 'ratings', 'reviews',
    'histogram', 'price', 'free', 'currency', 'priceText', 'offersIAP', 'IAPRange', 'developer', 'developerId', 'genre', 'genreId',
    'contentRating', 'adSupported', 'released', 'updated', 'version', 'recentChanges', 'url', 'available'];
  const out = {};
  for (const k of keep) if (a[k] !== undefined) out[k] = a[k];
  out.developerCountry = country;
  return out;
}

if (mode === 'apps') {
  ensureDir(path.join(RAW, 'apps'));
  for (const id of items) {
    const f = path.join(RAW, 'apps', `${id}.json`);
    if (fs.existsSync(f)) { log('cached', id); continue; }
    try {
      const a = await withRetry(`app ${id}`, () => gplay.app({ appId: id, country: 'us', lang: 'en', requestOptions: requestOptions() }), { retries: 2 });
      writeJsonAtomic(f, { _meta: { fetched_at_utc: nowIso(), country: 'us', status: 'ok' }, app: slimApp(a) });
      log('ok', id, '|', a.title, '|', a.maxInstalls, '|', a.ratings, '|', a.score);
    } catch (e) {
      writeJsonAtomic(f, { _meta: { fetched_at_utc: nowIso(), country: 'us', status: 'error', error: String(e.message).slice(0, 200) }, app: null });
      log('ERR', id, String(e.message).slice(0, 120));
    }
  }
} else if (mode === 'search') {
  ensureDir(path.join(RAW, 'search'));
  for (const term of items) {
    const f = path.join(RAW, 'search', `${slug(term)}.json`);
    if (fs.existsSync(f)) { log('cached', term); continue; }
    try {
      const res = await withRetry(`search ${term}`, () => gplay.search({ term, num: 30, country: 'us', lang: 'en', requestOptions: requestOptions() }), { retries: 2 });
      const rows = res.map((x, i) => ({ rank: i + 1, appId: x.appId, title: x.title, developer: x.developer, score: x.score, free: x.free }));
      writeJsonAtomic(f, { _meta: { fetched_at_utc: nowIso(), country: 'us', term, n: rows.length }, results: rows });
      log('ok', term, rows.length, rows.slice(0, 6).map((r) => r.appId).join(', '));
    } catch (e) {
      log('ERR', term, String(e.message).slice(0, 160));
    }
  }
} else {
  console.error('unknown mode'); process.exit(2);
}
