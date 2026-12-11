// b2b_gp_fetch.mjs — Google Play fetches for the gym-chain / coaching-platform (B2B2C) research job.
//
// Reuses the throttle, retry and scraper loader of gp_common.mjs. Three job types, read from a JSON job file:
//   { "apps": [{ "appId": "...", "country": "us" }],          -> gplay.app()       raw/b2b/gp_app/<appId>__<cc>.json
//     "searches": [{ "term": "...", "country": "us" }],        -> gplay.search()    raw/b2b/gp_search/<slug>__<cc>.json
//     "developers": [{ "devId": "...", "country": "us" }],     -> gplay.developer() raw/b2b/gp_dev/<slug>__<cc>.json
//     "reviews": [{ "appId": "...", "country": "us", "lang": "en", "num": 200 }] }
//                                                              -> gplay.reviews()   raw/b2b/gp_reviews/<appId>__<cc>_<lang>.json
//        (newest first; only score, text, date, version and thumbs-up count are kept - reviewer names, avatars
//         and review ids are dropped before the file is written)
//
// Usage:  GP_MIN_GAP_MS=900 node b2b_gp_fetch.mjs <jobs.json> [rawDir]
//   rawDir defaults to <session scratchpad>/raw/b2b (outside the repo). A cached response is never refetched.
//
// Contact details: listing records are passed through minimiseContact() (gp_country.mjs), which replaces the
// developer's street address, e-mail and phone by the developer country, so no contact data is stored.
// Search and developer results hold only public listing summaries (title, appId, developer, score, installs).

import fs from 'node:fs';
import path from 'node:path';
import { loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson, log, nowIso, slug, httpStats } from './gp_common.mjs';
import { minimiseContact } from './gp_country.mjs';

const jobFile = process.argv[2];
const RAW = process.argv[3] || '/tmp/claude-0/s/464126820108/scratchpad/raw/b2b';
if (!jobFile) { console.error('usage: node b2b_gp_fetch.mjs <jobs.json> [rawDir]'); process.exit(1); }
const jobs = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
const gplay = await loadGplay();

const summary = { apps_ok: 0, apps_404: 0, apps_err: 0, searches: 0, developers: 0, cached: 0 };

for (const j of jobs.apps || []) {
  const cc = j.country || 'us';
  const file = path.join(RAW, 'gp_app', `${j.appId}__${cc}.json`);
  if (readJson(file)) { summary.cached++; continue; }
  try {
    const data = await withRetry(`app ${j.appId} ${cc}`, () => gplay.app({ appId: j.appId, country: cc, lang: j.lang || 'en', requestOptions: requestOptions() }));
    writeJsonAtomic(file, { appId: j.appId, status: 'ok', country: cc, fetched_at: nowIso(), data: minimiseContact(data) });
    summary.apps_ok++;
    log(`app ok ${j.appId} ${cc} | ${data.title} | ${data.maxInstalls} | ${data.ratings} | ${data.score}`);
  } catch (e) {
    const nf = e && e.status === 404;
    writeJsonAtomic(file, { appId: j.appId, status: nf ? 'not_found' : 'error', country: cc, fetched_at: nowIso(), error: String(e.message).slice(0, 200) });
    if (nf) summary.apps_404++; else summary.apps_err++;
    log(`app ${nf ? '404' : 'ERR'} ${j.appId} ${cc} ${String(e.message).slice(0, 120)}`);
  }
}

const lite = (r) => ({ appId: r.appId, title: r.title, developer: r.developer, developerId: r.developerId, score: r.score, scoreText: r.scoreText, free: r.free, summary: r.summary });

for (const j of jobs.searches || []) {
  const cc = j.country || 'us';
  const file = path.join(RAW, 'gp_search', `${slug(j.term)}__${cc}.json`);
  if (readJson(file)) { summary.cached++; continue; }
  try {
    const res = await withRetry(`search ${j.term} ${cc}`, () => gplay.search({ term: j.term, num: j.num || 10, country: cc, lang: 'en', requestOptions: requestOptions() }));
    writeJsonAtomic(file, { term: j.term, country: cc, fetched_at: nowIso(), results: res.map(lite) });
    summary.searches++;
    log(`search ok "${j.term}" ${cc}: ${res.slice(0, 5).map((r) => `${r.appId} [${r.title} / ${r.developer}]`).join(' ; ')}`);
  } catch (e) {
    log(`search ERR "${j.term}" ${cc} ${String(e.message).slice(0, 160)}`);
  }
}

for (const j of jobs.developers || []) {
  const cc = j.country || 'us';
  const file = path.join(RAW, 'gp_dev', `${slug(j.devId)}__${cc}.json`);
  if (readJson(file)) { summary.cached++; continue; }
  try {
    const res = await withRetry(`developer ${j.devId} ${cc}`, () => gplay.developer({ devId: j.devId, num: j.num || 250, country: cc, lang: 'en', requestOptions: requestOptions() }));
    writeJsonAtomic(file, { devId: j.devId, country: cc, fetched_at: nowIso(), n: res.length, results: res.map(lite) });
    summary.developers++;
    log(`developer ok "${j.devId}" ${cc}: ${res.length} apps`);
  } catch (e) {
    writeJsonAtomic(file, { devId: j.devId, country: cc, fetched_at: nowIso(), n: null, error: String(e.message).slice(0, 200) });
    log(`developer ERR "${j.devId}" ${cc} ${String(e.message).slice(0, 160)}`);
  }
}

for (const j of jobs.reviews || []) {
  const cc = j.country || 'us';
  const lang = j.lang || 'en';
  const file = path.join(RAW, 'gp_reviews', `${j.appId}__${cc}_${lang}.json`);
  if (readJson(file)) { summary.cached++; continue; }
  try {
    const res = await withRetry(`reviews ${j.appId} ${cc}`, () => gplay.reviews({ appId: j.appId, sort: gplay.sort.NEWEST, num: j.num || 200, country: cc, lang, requestOptions: requestOptions() }));
    const reviews = (res.data || []).map((r) => ({ rating: r.score, text: r.text || '', updated: r.date ? new Date(r.date).toISOString().slice(0, 10) : '', version: r.version || '', votes: r.thumbsUp || 0 }));
    writeJsonAtomic(file, { app_id: j.appId, country: cc, lang, fetched_at: nowIso(), reviews });
    summary.reviews = (summary.reviews || 0) + 1;
    log(`reviews ok ${j.appId} ${cc}/${lang}: ${reviews.length}`);
  } catch (e) {
    log(`reviews ERR ${j.appId} ${cc} ${String(e.message).slice(0, 160)}`);
  }
}

log('done', JSON.stringify(summary), 'http requests:', httpStats.requests);
