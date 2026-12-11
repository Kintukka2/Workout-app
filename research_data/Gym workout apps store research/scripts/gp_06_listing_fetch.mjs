// gp_06_listing_fetch.mjs — Google Play listing teardown harvest (data safety, permissions, similar apps,
// developer portfolios) for the leading gym / strength workout apps. Collection date: 11 Dec 2026.
//
// App set (written to ../gp_listing/gp_listing_app_set.csv): every tier-1 and tier-2 app in the segments
// strength_tracker, ai_planner and programs_coaching of gp_universe.csv, plus the top 40
// massmarket_home_workout, top 15 gym_chain_member, top 10 coaching_platform_b2b and top 10 niche_discipline
// apps by max_installs.
//
// Calls (google-play-scraper 10.1.4, US storefront, English):
//   datasafety   gplay.datasafety({appId})             1 request per app (data safety page)
//   permissions  gplay.permissions({appId})            1 request per app
//   similar      listing page + its "Similar apps" cluster page, 2 requests per app (see NOTE below)
//   developer    gplay.developer({devId, num: 250})    1 request + pagination per developer
//   developer2   second pass: name-addressed developer page for numeric developer ids (the id page returns at
//                most 10 apps) and home-storefront retry for developers without a US developer page
//   devapps      gplay.app({appId}) for portfolio apps that are not in the first-wave listing cache (the first
//                100 apps of each developer page; the store's own list stops at 100)
//   simcheck     second view of the similar cluster for every 12th app (stability check)
//   simapps      gplay.app({appId}) for similar-apps targets absent from the first wave (all of them when
//                --simapps-min=1; default: only targets listed by 3+ set apps)
//
// Run on 11 Dec 2026, 08:12-08:49 UTC, as:
//   node gp_06_listing_fetch.mjs --steps=datasafety,permissions,similar,developer
//   node gp_06_listing_fetch.mjs --steps=developer2
//   node gp_06_listing_fetch.mjs --steps=simcheck,devapps
//   node gp_06_listing_fetch.mjs --steps=simapps --simapps-min=1
// then: python3 gp_07_listing_build.py   (reads the caches, writes ../gp_listing/)
//
// NOTE on `similar`: the scraper's similar() takes the FIRST cluster on the listing page whatever its title,
// which for many apps is "More by <developer>", and it drops the caller's request options on its second
// request. This script therefore performs the same two page requests with the scraper's own request and
// parsing modules, but selects the cluster whose title is exactly "Similar apps", records every cluster title
// found on the page and keeps both the apps shown inline on the listing and the first page (up to 50) of the
// cluster page, in the order returned.
//
// Usage: node gp_06_listing_fetch.mjs [--steps=datasafety,permissions,similar,developer,developer2,devapps,simcheck,simapps]
//                                     [--limit=N] [--similar-top=N] [--devapps-cap=N] [--simcheck-every=N]
//                                     [--simapps-min=N] [--refresh-errors]
//   simcheck (not in the default steps) takes a second view of the similar-apps cluster for every Nth app,
//   cached under similar_recheck/, to measure how stable the lists are between two requests.
//   simapps (not in the default steps; --simapps-min=N, default 3) fetches the listing of every similar-apps
//   target that at least N set apps list and that the first wave did not fetch.
//
// Raw responses are cached OUTSIDE the repo (GP_LISTING_RAW_DIR); a rerun never refetches a cached "ok",
// "not_found" or "no_similar_cluster" record. Developer contact fields are reduced to a country before any
// listing record is written, e-mail strings are removed from text fields, and descriptions returned inside
// similar / developer results are not kept.
//
// Etiquette: one global gate (>= 800 ms between request starts, i.e. <= 1.25 requests/s), 2 workers,
// 60 s back-off on HTTP 403 / 429, exponential back-off on other errors, stop after 6 consecutive failures.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  SCRAPER_DIR, OUT_DIR, loadGplay, readCsv, readJson, writeJsonAtomic, writeCsv, ensureDir, sleep, nowIso, log, runPool
} from './gp_common.mjs';
import { minimiseContact } from './gp_country.mjs';

const RAW = process.env.GP_LISTING_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/gp_listing';
const FIRST_WAVE_APPS = process.env.GP_RAW_DIR ? path.join(process.env.GP_RAW_DIR, 'apps') : '/tmp/claude-0/s/464126820108/scratchpad/raw/android/apps';
const LISTING_OUT = path.resolve(OUT_DIR, '..', 'gp_listing');
const MIN_GAP_MS = Math.max(800, Number(process.env.GP_LISTING_MIN_GAP_MS || 800));
const BASE = 'https://play.google.com';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const STEPS = new Set(String(args.steps || 'datasafety,permissions,similar,developer,developer2,devapps').split(','));
const SIMILAR_TOP = args['similar-top'] ? Number(args['similar-top']) : Infinity;
const DEVAPPS_CAP = args['devapps-cap'] ? Number(args['devapps-cap']) : 100; // listing fetches per developer portfolio

// ---- scraper + its request / parsing modules ---------------------------------------------------------------
const gplay = await loadGplay();
const req = createRequire(path.join(SCRAPER_DIR, 'package.json'));
const libDir = path.join(path.dirname(req.resolve('google-play-scraper')), 'lib');
const scriptData = (await import(pathToFileURL(path.join(libDir, 'utils', 'scriptData.js')).href)).default;
const libRequest = (await import(pathToFileURL(path.join(libDir, 'utils', 'request.js')).href)).default;

const P = (p, o) => p.reduce((a, k) => (a == null ? undefined : a[k]), o);
const scrubEmail = (s) => (typeof s === 'string' ? s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email removed]') : s);

// ---- throttle, retry, logging -------------------------------------------------------------------------------
let gateChain = Promise.resolve();
let lastStart = 0;
const http = { requests: 0, by: {} };
function gate() {
  const p = gateChain.then(async () => {
    const wait = lastStart + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastStart = Date.now();
    http.requests++;
  });
  gateChain = p.catch(() => {});
  return p;
}
function ro(capture) {
  return {
    retry: { limit: 0 },
    timeout: { request: 45000 },
    hooks: {
      beforeRequest: [async () => { await gate(); if (capture) capture.n = (capture.n || 0) + 1; }],
      afterResponse: [(resp) => { if (capture) { capture.status = resp.statusCode; capture.body = resp.body; } return resp; }]
    }
  };
}
const logFile = path.join(RAW, 'fetch_log.jsonl');
ensureDir(RAW);
const flog = (entry) => fs.appendFileSync(logFile, JSON.stringify({ t: nowIso(), ...entry }) + '\n');

let consecutiveFailures = 0;
class StopError extends Error {}
async function withRetry(label, fn) {
  let attempt = 0;
  for (;;) {
    try {
      const out = await fn();
      consecutiveFailures = 0;
      return out;
    } catch (e) {
      if (e && e.status === 404) { consecutiveFailures = 0; throw e; }
      attempt++;
      const blocked = e && (e.status === 403 || e.status === 429);
      if (attempt > (blocked ? 3 : 3)) {
        consecutiveFailures++;
        if (consecutiveFailures >= 6) throw new StopError(`6 consecutive calls failed (last ${label}: ${e.message})`);
        throw e;
      }
      const delay = blocked ? 60000 : 2000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 1000);
      log(`retry ${attempt} for ${label} in ${delay} ms — status ${e && e.status} ${String(e && e.message).slice(0, 140)}`);
      await sleep(delay);
    }
  }
}
const done = (file) => {
  const prev = fs.existsSync(file) ? readJson(file) : null;
  if (!prev) return false;
  if (prev.status === 'error') return !args['refresh-errors'];
  return true;
};

// ---- app set ----------------------------------------------------------------------------------------------
const universe = readCsv(path.join(OUT_DIR, 'gp_universe.csv'));
const master = new Map(readJson(path.join(OUT_DIR, 'gp_apps_master.json')).map((a) => [a.app_id, a]));
const inst = (r) => Number(r.max_installs) || 0;
const byInstalls = (a, b) => inst(b) - inst(a) || a.app_id.localeCompare(b.app_id);
const set = [];
for (const r of universe) {
  if (['strength_tracker', 'ai_planner', 'programs_coaching'].includes(r.segment) && ['1', '2'].includes(r.tier)) set.push({ ...r, selection_basis: `tier${r.tier}` });
}
for (const [seg, n] of [['massmarket_home_workout', 40], ['gym_chain_member', 15], ['coaching_platform_b2b', 10], ['niche_discipline', 10]]) {
  universe.filter((r) => r.segment === seg).sort(byInstalls).slice(0, n).forEach((r) => set.push({ ...r, selection_basis: `top${n}_by_installs` }));
}
set.sort(byInstalls);
set.forEach((r, i) => { r.installs_rank_in_set = i + 1; r.in_top80 = i < 80; r.developer_id = master.get(r.app_id)?.developer_id || ''; });
ensureDir(LISTING_OUT);
writeCsv(path.join(LISTING_OUT, 'gp_listing_app_set.csv'),
  ['app_id', 'title', 'developer', 'developer_id', 'segment', 'tier', 'max_installs', 'selection_basis', 'installs_rank_in_set', 'in_top80'], set);
let apps = set;
if (args.limit) apps = apps.slice(0, Number(args.limit));
log(`app set: ${set.length} apps (${[...new Set(set.map((r) => r.segment))].map((s) => `${s} ${set.filter((r) => r.segment === s).length}`).join(', ')}); working on ${apps.length}`);

let stop = false;
const counters = {};
const bump = (k) => { counters[k] = (counters[k] || 0) + 1; };
async function guarded(kind, id, fn) {
  if (stop) return;
  try { await fn(); } catch (e) {
    bump(`${kind}_error`);
    flog({ kind, id, status: 'error', http_status: e && e.status, error: String(e && e.message).slice(0, 300) });
    log(`${kind} ${id}: ERROR ${String(e && e.message).slice(0, 200)}`);
    if (e instanceof StopError) stop = true;
  }
}

// ---- 1. data safety ----------------------------------------------------------------------------------------
async function fetchDataSafety(appId) {
  const file = path.join(RAW, 'datasafety', `${appId}.json`);
  if (done(file)) { bump('datasafety_cached'); return; }
  const cap = {};
  try {
    const data = await withRetry(`datasafety ${appId}`, () => gplay.datasafety({ appId, lang: 'en', requestOptions: ro(cap) }));
    // keep the raw data-safety node as well, so that "No data collected" / "No data shared" declarations can be
    // told apart from a missing section
    let node = null;
    try { node = P(['ds:3', 1, 2, 1, 138], scriptData.parse(cap.body)) ?? null; } catch { node = null; }
    const headers = node ? {
      shared_header: P([4, 0, 1], node) ?? null,
      collected_header: P([4, 1, 1], node) ?? null,
      security_header: P([9, 1], node) ?? null
    } : null;
    writeJsonAtomic(file, { appId, status: 'ok', fetched_at: nowIso(), http_status: cap.status, bytes: cap.body ? cap.body.length : null, data, headers, raw_node: node });
    flog({ kind: 'datasafety', id: appId, status: 'ok', http_status: cap.status, collected: data.collectedData.length, shared: data.sharedData.length, practices: data.securityPractices.length });
    bump('datasafety_ok');
  } catch (e) {
    if (e && e.status === 404) {
      writeJsonAtomic(file, { appId, status: 'not_found', fetched_at: nowIso(), http_status: 404, data: null });
      flog({ kind: 'datasafety', id: appId, status: 'not_found', http_status: 404 });
      bump('datasafety_not_found');
      return;
    }
    writeJsonAtomic(file, { appId, status: 'error', fetched_at: nowIso(), http_status: e && e.status, error: String(e && e.message).slice(0, 300) });
    throw e;
  }
}

// ---- 2. permissions ----------------------------------------------------------------------------------------
async function fetchPermissions(appId) {
  const file = path.join(RAW, 'permissions', `${appId}.json`);
  if (done(file)) { bump('permissions_cached'); return; }
  const cap = {};
  try {
    const data = await withRetry(`permissions ${appId}`, () => gplay.permissions({ appId, lang: 'en', country: 'us', requestOptions: ro(cap) }));
    let nullPayload = null;
    try { nullPayload = JSON.parse(JSON.parse(cap.body.substring(5))[0][2]) === null; } catch { nullPayload = null; }
    writeJsonAtomic(file, { appId, status: 'ok', fetched_at: nowIso(), http_status: cap.status, null_payload: nullPayload, data });
    flog({ kind: 'permissions', id: appId, status: 'ok', http_status: cap.status, n: data.length, null_payload: nullPayload });
    bump('permissions_ok');
  } catch (e) {
    writeJsonAtomic(file, { appId, status: 'error', fetched_at: nowIso(), http_status: e && e.status, error: String(e && e.message).slice(0, 300) });
    throw e;
  }
}

// ---- 3. similar apps ----------------------------------------------------------------------------------------
const mapListApp = (a) => ({
  appId: P([0, 0], a), title: P([3], a), developer: P([14], a), score: P([4, 1], a) ?? null,
  price: P([8, 1, 0, 0], a) != null ? P([8, 1, 0, 0], a) / 1e6 : null, currency: P([8, 1, 0, 1], a) ?? null
});
// Fields read from the same listing page that the similar-apps request loads anyway (a fresh `app` view of the
// listing): the first-wave cache keeps screenshot URLs only, so the pixel sizes that separate phone, tablet and
// watch screenshots are taken here, together with a few counters for a same-day consistency check.
function listingSnapshot(parsed) {
  const n = P(['ds:5', 1, 2], parsed);
  if (!n) return null;
  const hist = P([51, 1], n);
  return {
    title: P([0, 0], n) ?? null,
    max_installs: P([13, 2], n) ?? null,
    ratings: P([51, 2, 1], n) ?? null,
    score: P([51, 0, 1], n) ?? null,
    histogram: hist ? [1, 2, 3, 4, 5].map((k) => P([k, 1], hist) ?? null) : null,
    updated_ts: P([145, 0, 1, 0], n) ?? null,
    version: P([140, 0, 0, 0], n) ?? null,
    iap_range: P([19, 0], n) ?? null,
    ad_supported: Boolean(P([48], n)),
    screenshots: (P([78, 0], n) || []).map((s) => P([2], s) ?? null),
    video: Boolean(P([100, 0, 0, 3, 2], n)),
    preview_video: Boolean(P([100, 1, 2, 0, 2], n))
  };
}
async function fetchSimilar(appId, folder = 'similar') {
  const file = path.join(RAW, folder, `${appId}.json`);
  const prevSim = fs.existsSync(file) ? readJson(file) : null;
  if (done(file) && prevSim && (prevSim.status === 'not_found' || prevSim.status === 'error' || prevSim.listing !== undefined)) { bump(`${folder}_cached`); return; }
  const cap1 = {};
  const cap2 = {};
  try {
    const out = await withRetry(`similar ${appId}`, async () => {
      const body1 = await libRequest({ url: `${BASE}/store/apps/details?id=${encodeURIComponent(appId)}&hl=en&gl=us`, followRedirect: true, ...ro(cap1) });
      const parsed = scriptData.parse(body1);
      const listing = listingSnapshot(parsed);
      const clusters = scriptData.extractDataWithServiceRequestId(parsed, { path: [1, 1], useServiceRequestId: 'ag2B9c' }) || [];
      const info = (Array.isArray(clusters) ? clusters : []).map((c) => ({
        title: P([21, 1, 0], c) ?? null,
        url: P([21, 1, 2, 4, 2], c) ?? null,
        inline: (P([21, 0], c) || []).map(mapListApp).filter((x) => x.appId)
      }));
      const sim = info.find((c) => c.title === 'Similar apps');
      const res = { listing, cluster_titles: info.map((c) => c.title), first_cluster_title: info[0]?.title ?? null, inline: sim ? sim.inline : [], cluster: [], more_pages: null };
      if (!sim || !sim.url) return { status: 'no_similar_cluster', ...res };
      const body2 = await libRequest({ url: `${BASE}${sim.url}&gl=us&hl=en`, followRedirect: true, ...ro(cap2) });
      const p2 = scriptData.parse(body2);
      res.cluster_page_title = P(['ds:3', 0, 1, 0, 21, 1, 0], p2) ?? null;
      res.cluster = (P(['ds:3', 0, 1, 0, 21, 0], p2) || []).map(mapListApp).filter((x) => x.appId).map((x, i) => ({ rank: i + 1, ...x }));
      res.more_pages = Boolean(P(['ds:3', 0, 1, 0, 21, 1, 3, 1], p2));
      return { status: 'ok', ...res };
    });
    writeJsonAtomic(file, { appId, fetched_at: nowIso(), http_status: [cap1.status ?? null, cap2.status ?? null], ...out });
    flog({ kind: folder, id: appId, status: out.status, http_status: cap1.status, inline: out.inline.length, cluster: out.cluster.length, first_cluster_title: out.first_cluster_title });
    bump(`${folder}_${out.status}`);
  } catch (e) {
    if (e && e.status === 404) {
      writeJsonAtomic(file, { appId, status: 'not_found', fetched_at: nowIso(), http_status: [404, null] });
      flog({ kind: folder, id: appId, status: 'not_found', http_status: 404 });
      bump(`${folder}_not_found`);
      return;
    }
    writeJsonAtomic(file, { appId, status: 'error', fetched_at: nowIso(), http_status: [e && e.status, null], error: String(e && e.message).slice(0, 300) });
    throw e;
  }
}

// ---- 4. developer portfolios --------------------------------------------------------------------------------
const devKey = (id) => (/^\d+$/.test(id) ? `id_${id}` : `name_${id.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 80)}`);
const devArg = (id) => (/^\d+$/.test(id) ? id : decodeURIComponent(id.replace(/\+/g, ' ')));
async function fetchDeveloper(devId, displayName) {
  const file = path.join(RAW, 'developer', `${devKey(devId)}.json`);
  if (done(file)) { bump('developer_cached'); return; }
  const cap = {};
  try {
    const list = await withRetry(`developer ${devId}`, () => gplay.developer({ devId: devArg(devId), lang: 'en', country: 'us', num: 250, requestOptions: ro(cap) }));
    const appsOut = list.map((x, i) => ({ rank: i + 1, appId: x.appId, title: x.title, developer: x.developer, score: x.score ?? null, free: x.free ?? null, price: x.price ?? null, currency: x.currency ?? null }));
    writeJsonAtomic(file, { devId, developer: displayName, status: 'ok', fetched_at: nowIso(), requests: cap.n || null, capped_at_250: appsOut.length >= 250, apps: appsOut });
    flog({ kind: 'developer', id: devId, status: 'ok', n: appsOut.length, requests: cap.n });
    bump('developer_ok');
  } catch (e) {
    if (e && e.status === 404) {
      writeJsonAtomic(file, { devId, developer: displayName, status: 'not_found', fetched_at: nowIso(), apps: [] });
      flog({ kind: 'developer', id: devId, status: 'not_found', http_status: 404 });
      bump('developer_not_found');
      return;
    }
    writeJsonAtomic(file, { devId, developer: displayName, status: 'error', fetched_at: nowIso(), http_status: e && e.status, error: String(e && e.message).slice(0, 300), apps: [] });
    throw e;
  }
}

// ---- 4b. developer portfolios, second pass --------------------------------------------------------------------
// Two limits of the first pass are repaired here:
//  (1) for a developer addressed by a numeric id, developer() reads the /store/apps/dev page, which shows at most
//      10 apps in its first cluster; the name-addressed page (/store/apps/developer?id=<display name>) lists the
//      whole portfolio, so it is fetched as well and the build script unions the two lists;
//  (2) a developer whose apps are not offered in the US storefront has no US developer page (HTTP 404); the page
//      is then requested in the developer's home storefront.
async function fetchDeveloperByName(devId, name, countries) {
  const file = path.join(RAW, 'developer_byname', `${devKey(devId)}.json`);
  if (done(file)) { bump('developer_byname_cached'); return; }
  const tried = [];
  try {
    for (const country of countries) {
      const cap = {};
      try {
        const list = await withRetry(`developer-by-name ${name}/${country}`, () => gplay.developer({ devId: name, lang: 'en', country, num: 250, requestOptions: ro(cap) }));
        tried.push({ country, status: 'ok' });
        const appsOut = list.map((x, i) => ({ rank: i + 1, appId: x.appId, title: x.title, developer: x.developer, score: x.score ?? null, free: x.free ?? null, price: x.price ?? null, currency: x.currency ?? null }));
        writeJsonAtomic(file, { devId, developer: name, status: 'ok', country, tried, fetched_at: nowIso(), requests: cap.n || null, capped_at_250: appsOut.length >= 250, apps: appsOut });
        flog({ kind: 'developer_byname', id: devId, status: 'ok', country, n: appsOut.length, requests: cap.n });
        bump('developer_byname_ok');
        return;
      } catch (e) {
        if (e && e.status === 404) { tried.push({ country, status: 'not_found' }); continue; }
        throw e;
      }
    }
    writeJsonAtomic(file, { devId, developer: name, status: 'not_found', tried, fetched_at: nowIso(), apps: [] });
    flog({ kind: 'developer_byname', id: devId, status: 'not_found', http_status: 404, tried: tried.map((t) => `${t.country}:${t.status}`).join(',') });
    bump('developer_byname_not_found');
  } catch (e) {
    writeJsonAtomic(file, { devId, developer: name, status: 'error', tried, fetched_at: nowIso(), http_status: e && e.status, error: String(e && e.message).slice(0, 300), apps: [] });
    throw e;
  }
}

// ---- 5. listing details for portfolio apps that the first wave did not fetch ---------------------------------
async function fetchApp(appId, countries = ['us']) {
  const file = path.join(RAW, 'apps', `${appId}.json`);
  if (done(file)) { bump('devapps_cached'); return; }
  const tried = [];
  try {
    for (const country of countries) {
      const cap = {};
      try {
        const data = await withRetry(`app ${appId}/${country}`, () => gplay.app({ appId, country, lang: 'en', requestOptions: ro(cap) }));
        tried.push({ country, status: 'ok' });
        const min = minimiseContact(data);
        for (const f of ['description', 'descriptionHTML', 'summary', 'recentChanges']) min[f] = scrubEmail(min[f]);
        delete min.comments;
        writeJsonAtomic(file, { appId, status: 'ok', detail_country: country, lang: 'en', fetched_at: nowIso(), tried, data: min });
        flog({ kind: 'app', id: appId, status: 'ok', http_status: cap.status, country });
        bump('devapps_ok');
        return;
      } catch (e) {
        if (e && e.status === 404) { tried.push({ country, status: 'not_found' }); continue; }
        throw e;
      }
    }
    writeJsonAtomic(file, { appId, status: 'not_found', detail_country: null, fetched_at: nowIso(), tried, data: null });
    flog({ kind: 'app', id: appId, status: 'not_found', http_status: 404, tried: tried.map((t) => `${t.country}:${t.status}`).join(',') });
    bump('devapps_not_found');
  } catch (e) {
    writeJsonAtomic(file, { appId, status: 'error', fetched_at: nowIso(), tried, http_status: e && e.status, error: String(e && e.message).slice(0, 300) });
    throw e;
  }
}

// ---- run ---------------------------------------------------------------------------------------------------
const t0 = Date.now();
if (STEPS.has('datasafety')) {
  await runPool(apps, 2, (r) => guarded('datasafety', r.app_id, () => fetchDataSafety(r.app_id)));
  log(`datasafety done — ${JSON.stringify(counters)} http ${http.requests}`);
}
if (STEPS.has('permissions') && !stop) {
  await runPool(apps, 2, (r) => guarded('permissions', r.app_id, () => fetchPermissions(r.app_id)));
  log(`permissions done — ${JSON.stringify(counters)} http ${http.requests}`);
}
if (STEPS.has('similar') && !stop) {
  const simApps = apps.filter((r) => r.installs_rank_in_set <= SIMILAR_TOP);
  await runPool(simApps, 2, (r) => guarded('similar', r.app_id, () => fetchSimilar(r.app_id)));
  log(`similar done — ${JSON.stringify(counters)} http ${http.requests}`);
}
if (STEPS.has('simcheck') && !stop) {
  // stability check: a second view of the similar-apps cluster for every Nth app of the set (default 12th)
  const every = Number(args['simcheck-every'] || 12);
  const sample = set.filter((r, i) => i % every === 0);
  await runPool(sample, 2, (r) => guarded('similar_recheck', r.app_id, () => fetchSimilar(r.app_id, 'similar_recheck')));
  log(`simcheck done (${sample.length} apps) — ${JSON.stringify(counters)} http ${http.requests}`);
}
const devs = new Map();
for (const r of apps) if (r.developer_id && !devs.has(r.developer_id)) devs.set(r.developer_id, r.developer);
if (STEPS.has('developer') && !stop) {
  await runPool([...devs.entries()], 2, ([id, name]) => guarded('developer', id, () => fetchDeveloper(id, name)));
  log(`developer done — ${JSON.stringify(counters)} http ${http.requests}`);
}
if (STEPS.has('developer2') && !stop) {
  const jobs = [];
  for (const [id, name] of devs.entries()) {
    const first = readJson(path.join(RAW, 'developer', `${devKey(id)}.json`));
    const home = (master.get(apps.find((r) => r.developer_id === id).app_id)?.developer_country_iso2 || '').toLowerCase();
    if (/^\d+$/.test(id)) jobs.push([id, name, [...new Set(['us', home].filter(Boolean))]]);
    else if (first && first.status === 'not_found' && home && home !== 'us') jobs.push([id, devArg(id), [home]]);
  }
  await runPool(jobs, 2, ([id, name, countries]) => guarded('developer_byname', id, () => fetchDeveloperByName(id, name, countries)));
  log(`developer2 done (${jobs.length} developers) — ${JSON.stringify(counters)} http ${http.requests}`);
}
// union of the developer-page lists (name-addressed list first when there is one), same developer name only
function portfolio(id, name) {
  const a = readJson(path.join(RAW, 'developer_byname', `${devKey(id)}.json`));
  const b = readJson(path.join(RAW, 'developer', `${devKey(id)}.json`));
  const out = [];
  const seenIds = new Set();
  for (const rec of [a, b]) {
    if (!rec || rec.status !== 'ok') continue;
    for (const x of rec.apps) {
      if (!x.appId || seenIds.has(x.appId)) continue;
      if (rec === a && /^\d+$/.test(id) && x.developer !== name) continue; // a name-addressed page may mix same-named developers
      seenIds.add(x.appId);
      out.push(x);
    }
  }
  return out;
}
if (STEPS.has('devapps') && !stop) {
  const want = [];
  const seen = new Set();
  for (const [id, name] of devs.entries()) {
    const home = (master.get(apps.find((r) => r.developer_id === id).app_id)?.developer_country_iso2 || '').toLowerCase();
    // portfolio order is the store's own order on the developer page; only the first DEVAPPS_CAP are fetched
    for (const a of portfolio(id, name).slice(0, DEVAPPS_CAP)) {
      if (!a.appId || seen.has(a.appId)) continue;
      seen.add(a.appId);
      const first = readJson(path.join(FIRST_WAVE_APPS, `${a.appId}.json`));
      if (first && first.status === 'ok') continue; // already harvested today by the first wave
      want.push([a.appId, [...new Set(['us', home].filter(Boolean))]]); // home storefront if the US one has no listing
    }
  }
  log(`devapps: ${seen.size} portfolio apps within cap ${DEVAPPS_CAP}; ${want.length} need a listing fetch`);
  await runPool(want, 2, ([id, countries]) => guarded('devapps', id, () => fetchApp(id, countries)));
  log(`devapps done — ${JSON.stringify(counters)} http ${http.requests}`);
}
if (STEPS.has('simapps') && !stop) {
  // listings of the apps that several set apps list as similar but that the first wave never fetched
  const minIn = Number(args['simapps-min'] || 3);
  const indeg = new Map();
  for (const r of set) {
    const rec = readJson(path.join(RAW, 'similar', `${r.app_id}.json`));
    if (!rec || rec.status !== 'ok') continue;
    for (const id of new Set((rec.cluster || []).map((x) => x.appId))) if (id !== r.app_id) indeg.set(id, (indeg.get(id) || 0) + 1);
  }
  const want = [...indeg.entries()].filter(([id, n]) => n >= minIn).sort((a, b) => b[1] - a[1]).map(([id]) => id)
    .filter((id) => { const first = readJson(path.join(FIRST_WAVE_APPS, `${id}.json`)); return !(first && first.status === 'ok'); });
  log(`simapps: ${indeg.size} similar targets, ${want.length} with in-degree >= ${minIn} need a listing fetch`);
  await runPool(want, 2, (id) => guarded('simapps', id, () => fetchApp(id, ['us'])));
  log(`simapps done — ${JSON.stringify(counters)} http ${http.requests}`);
}
log(`finished${stop ? ' (STOPPED EARLY)' : ''} in ${Math.round((Date.now() - t0) / 1000)} s — http requests through the gate ${http.requests} — ${JSON.stringify(counters)}`);
