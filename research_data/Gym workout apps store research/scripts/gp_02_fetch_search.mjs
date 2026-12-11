// gp_02_fetch_search.mjs — Google Play keyword search rankings via google-play-scraper `search()`.
//
//   gplay.search({ term, num: 50, country, lang: 'en' }) for every keyword in gp_common.mjs KEYWORDS.
//   Default storefronts: us, gb, au, ca, de (the brief requires us for all keywords, gb + au for >= 40).
//
// Usage:  node gp_02_fetch_search.mjs [--countries=us,gb,au] [--refresh]
//
// NOTE (observed 11 Dec 2026): the public web search page returns at most 30 apps per query and carries no
// pagination token, so `num: 50` yields <= 30 results (20 when the store shows a featured exact-match card
// plus a 19-app list, which happens for navigational / brand queries). The count returned is recorded.
//
// Each cache file: { keyword, country, lang, num_requested, fetched_at, status, count, results[] }

import fs from 'node:fs';
import {
  SEARCH_COUNTRIES, SEARCH_NUM, KEYWORDS, loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson,
  searchFile, appendFetchLog, log, nowIso, httpStats, runPool, CircuitOpenError
} from './gp_common.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const countries = typeof args.countries === 'string' ? args.countries.split(',') : SEARCH_COUNTRIES;
const gplay = await loadGplay();

const jobs = [];
for (const country of countries) for (const k of KEYWORDS) jobs.push({ country, keyword: k.keyword });

let fetched = 0;
let cached = 0;
let failed = 0;
let stop = false;
await runPool(jobs, 2, async (job) => {
  if (stop) return;
  const file = searchFile(job.country, job.keyword);
  if (!args.refresh && fs.existsSync(file) && readJson(file)?.status === 'ok') { cached++; return; }
  try {
    const results = await withRetry(`search ${job.country}/${job.keyword}`, () => gplay.search({ term: job.keyword, num: SEARCH_NUM, country: job.country, lang: 'en', requestOptions: requestOptions() }));
    writeJsonAtomic(file, { keyword: job.keyword, country: job.country, lang: 'en', num_requested: SEARCH_NUM, fetched_at: nowIso(), status: 'ok', count: results.length, results });
    appendFetchLog({ kind: 'search', ...job, status: 'ok', count: results.length });
    fetched++;
    if (fetched % 25 === 0) log(`search progress: fetched ${fetched}, cached ${cached}, failed ${failed}`);
  } catch (e) {
    failed++;
    appendFetchLog({ kind: 'search', ...job, status: 'error', error: String(e.message).slice(0, 300) });
    log(`search ${job.country} "${job.keyword}": ERROR ${e.message}`);
    if (e instanceof CircuitOpenError) stop = true;
  }
});
log(`search done — fetched ${fetched}, already cached ${cached}, failed ${failed}, http requests ${httpStats.requests}`);
