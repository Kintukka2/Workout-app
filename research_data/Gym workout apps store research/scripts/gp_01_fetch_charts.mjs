// gp_01_fetch_charts.mjs — Google Play top charts via google-play-scraper `list()`.
//
//   Health & Fitness: top free / top paid / top grossing for us, gb, au, ca, de, in, br (num 200 requested)
//   Overall (category APPLICATION): top free / top paid / top grossing for us
//
// Usage:  node gp_01_fetch_charts.mjs [--tag=recheck] [--refresh]
//   --tag=NAME   write to raw/android/charts_NAME instead of raw/android/charts (used for a stability re-check)
//   --refresh    ignore existing cache files
//
// Each cache file: { scope, category, collection, country, lang, num_requested, fetched_at, status, count, note, results[] }
// status = ok | empty (store answered HTTP 200 with no app list for this chart) | error (not cached as success).

import fs from 'node:fs';
import {
  CHART_COUNTRIES, COLLECTIONS, CHART_NUM, loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson,
  chartFile, appendFetchLog, log, nowIso, httpStats, CircuitOpenError
} from './gp_common.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const tag = typeof args.tag === 'string' ? args.tag : '';
const gplay = await loadGplay();

const jobs = [];
for (const country of CHART_COUNTRIES) for (const collection of COLLECTIONS) jobs.push({ scope: 'health_fitness', category: 'HEALTH_AND_FITNESS', collection, country });
for (const collection of COLLECTIONS) jobs.push({ scope: 'overall', category: 'APPLICATION', collection, country: 'us' });

// The store answers an empty chart with HTTP 200 and a payload that has no app list; the scraper then throws
// a TypeError while mapping. Detect that case from the captured body instead of treating it as a failure.
function isEmptyChartResponse(capture) {
  if (!capture || capture.status !== 200 || typeof capture.body !== 'string') return false;
  try {
    const input = JSON.parse(capture.body.split('\n')[3]);
    const payload = JSON.parse(input[0][2]);
    return Array.isArray(payload) && Array.isArray(payload[0]) && payload[0][1] == null;
  } catch {
    return false;
  }
}

let fetched = 0;
let cached = 0;
let failed = 0;
for (const job of jobs) {
  const file = chartFile(job.scope, job.collection, job.country, tag);
  if (!args.refresh && fs.existsSync(file) && readJson(file)?.status) { cached++; continue; }
  const capture = {};
  const base = { ...job, lang: 'en', num_requested: CHART_NUM };
  try {
    const results = await withRetry(`chart ${job.scope}/${job.collection}/${job.country}`, async () => {
      try {
        return await gplay.list({ category: gplay.category[job.category], collection: gplay.collection[job.collection], country: job.country, lang: 'en', num: CHART_NUM, requestOptions: requestOptions(capture) });
      } catch (e) {
        if (isEmptyChartResponse(capture)) return { __empty: true };
        throw e;
      }
    });
    const record = results.__empty
      ? { ...base, fetched_at: nowIso(), status: 'empty', count: 0, note: 'HTTP 200 with no app list in payload (store returned an empty chart)', results: [] }
      : { ...base, fetched_at: nowIso(), status: 'ok', count: results.length, note: results.length < CHART_NUM ? `store returned ${results.length} of ${CHART_NUM} requested` : '', results };
    writeJsonAtomic(file, record);
    appendFetchLog({ kind: 'chart', tag, ...job, status: record.status, count: record.count });
    log(`chart ${job.scope} ${job.collection} ${job.country}: ${record.status} ${record.count}`);
    fetched++;
  } catch (e) {
    failed++;
    appendFetchLog({ kind: 'chart', tag, ...job, status: 'error', error: String(e.message).slice(0, 300) });
    log(`chart ${job.scope} ${job.collection} ${job.country}: ERROR ${e.message}`);
    if (e instanceof CircuitOpenError) break;
  }
}
log(`charts done — fetched ${fetched}, already cached ${cached}, failed ${failed}, http requests ${httpStats.requests}`);
