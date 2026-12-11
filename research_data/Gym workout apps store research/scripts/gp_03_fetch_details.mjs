// gp_03_fetch_details.mjs — Google Play listing details via google-play-scraper `app()`.
//
//   gplay.app({ appId, country: 'us', lang: 'en' }) for every unique app found in the cached charts and
//   keyword searches. Apps that are not published in the US storefront (HTTP 404) are retried in the
//   storefront(s) where they were seen (gb, au, ca, de, in, br) so that the record is not left empty; the
//   storefront that served the listing is stored as `detail_country`.
//
// Usage:  node gp_03_fetch_details.mjs [--limit=N] [--refresh-errors] [--minimise-cache]
//   --minimise-cache  only rewrite existing cache files without contact fields (no network)
//
// Fetch order (priority): Health & Fitness chart apps, then US keyword results, then other-storefront keyword
// results, then apps that only appear on the overall US charts.
//
// Each cache file raw/android/apps/<appId>.json:
//   { appId, status: ok | not_found, detail_country, lang, fetched_at, tried: [{country, status}], data }
// `data` is the scraper's parsed listing object with ONE change: the developer's street address, e-mail and
// phone fields are replaced by `developerCountry` ({iso2, name, basis}) before the record is written, so no
// contact details are stored anywhere (see minimiseContact() in gp_country.mjs).

import fs from 'node:fs';
import path from 'node:path';
import {
  RAW_DIR, loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson, appFile, appendFetchLog, log, nowIso,
  httpStats, runPool, CircuitOpenError
} from './gp_common.mjs';
import { minimiseContact } from './gp_country.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
if (args['minimise-cache']) {
  const dir = path.join(RAW_DIR, 'apps');
  let changed = 0;
  for (const f of fs.readdirSync(dir)) {
    const file = path.join(dir, f);
    const rec = readJson(file);
    if (!rec || !rec.data || Object.prototype.hasOwnProperty.call(rec.data, 'developerCountry')) continue;
    writeJsonAtomic(file, { ...rec, data: minimiseContact(rec.data) });
    changed++;
  }
  log(`minimise-cache: rewrote ${changed} cached listings without contact fields`);
  process.exit(0);
}
const gplay = await loadGplay();

// ---- build the app set with priorities and the storefronts each app was seen in -------------------------
const seen = new Map(); // appId -> { prio, countries:Set }
const note = (appId, prio, country) => {
  if (!appId) return;
  const e = seen.get(appId) || { prio: 9, countries: new Set() };
  e.prio = Math.min(e.prio, prio);
  e.countries.add(country);
  seen.set(appId, e);
};
const chartsDir = path.join(RAW_DIR, 'charts');
for (const f of fs.readdirSync(chartsDir)) {
  const c = readJson(path.join(chartsDir, f));
  for (const r of c?.results || []) note(r.appId, c.scope === 'health_fitness' ? 1 : 4, c.country);
}
const searchDir = path.join(RAW_DIR, 'search');
for (const country of fs.readdirSync(searchDir)) {
  for (const f of fs.readdirSync(path.join(searchDir, country))) {
    const s = readJson(path.join(searchDir, country, f));
    for (const r of s?.results || []) note(r.appId, country === 'us' ? 2 : 3, country);
  }
}
let queue = [...seen.entries()].map(([appId, e]) => ({ appId, ...e })).sort((a, b) => a.prio - b.prio || a.appId.localeCompare(b.appId));
if (args.limit) queue = queue.slice(0, Number(args.limit));
log(`unique apps: ${seen.size}; queue ${queue.length} (prio1 ${queue.filter((q) => q.prio === 1).length}, prio2 ${queue.filter((q) => q.prio === 2).length}, prio3 ${queue.filter((q) => q.prio === 3).length}, prio4 ${queue.filter((q) => q.prio === 4).length})`);

const FALLBACK_ORDER = ['gb', 'au', 'ca', 'de', 'in', 'br'];
let fetched = 0;
let cached = 0;
let notFound = 0;
let failed = 0;
let stop = false;

await runPool(queue, 3, async (item) => {
  if (stop) return;
  const file = appFile(item.appId);
  const prev = fs.existsSync(file) ? readJson(file) : null;
  if (prev && (prev.status === 'ok' || (prev.status === 'not_found' && !args['refresh-errors']))) { cached++; return; }
  const countries = ['us', ...FALLBACK_ORDER.filter((c) => item.countries.has(c))];
  const tried = [];
  try {
    let data = null;
    let detailCountry = null;
    for (const country of countries) {
      try {
        data = await withRetry(`app ${item.appId}/${country}`, () => gplay.app({ appId: item.appId, country, lang: 'en', requestOptions: requestOptions() }));
        tried.push({ country, status: 'ok' });
        detailCountry = country;
        break;
      } catch (e) {
        if (e && e.status === 404) { tried.push({ country, status: 'not_found' }); continue; }
        throw e;
      }
    }
    if (data) {
      writeJsonAtomic(file, { appId: item.appId, status: 'ok', detail_country: detailCountry, lang: 'en', fetched_at: nowIso(), tried, data: minimiseContact(data) });
      fetched++;
    } else {
      writeJsonAtomic(file, { appId: item.appId, status: 'not_found', detail_country: null, lang: 'en', fetched_at: nowIso(), tried, data: null });
      notFound++;
    }
    appendFetchLog({ kind: 'app', appId: item.appId, status: data ? 'ok' : 'not_found', detail_country: detailCountry, tried: tried.map((t) => `${t.country}:${t.status}`).join(',') });
    const done = fetched + notFound;
    if (done % 100 === 0) log(`details progress: fetched ${fetched}, not found ${notFound}, cached ${cached}, failed ${failed}, http ${httpStats.requests}`);
  } catch (e) {
    failed++;
    appendFetchLog({ kind: 'app', appId: item.appId, status: 'error', error: String(e.message).slice(0, 300) });
    log(`app ${item.appId}: ERROR ${String(e.message).slice(0, 200)}`);
    if (e instanceof CircuitOpenError) stop = true;
  }
});
log(`details done — fetched ${fetched}, not found ${notFound}, already cached ${cached}, failed ${failed}, http requests ${httpStats.requests}`);
