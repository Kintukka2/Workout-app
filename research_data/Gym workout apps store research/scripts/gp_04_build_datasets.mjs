// gp_04_build_datasets.mjs — turn the raw Google Play cache into the derived datasets in ../android/.
//
// Outputs (all UTF-8, LF, header row; every file < 15 MB):
//   gp_charts.csv               country, collection, scope, rank, app_id, title, developer
//   gp_keyword_rankings.csv     country, keyword, rank, app_id, title, developer
//   gp_keywords.csv             keyword list with analyst group / core / brand flags and results returned per storefront
//   gp_collection_log.csv       one row per chart / search call: what was requested, what the store returned, UTC timestamp
//   gp_apps_master.csv / .json  one record per unique app (listing fields, chart ranks, keyword visibility, classification)
//   gp_universe.csv             apps relevant to gym / strength / workout training with segment + tier
//
// Usage:  node gp_04_build_datasets.mjs
//
// Privacy: only the developer's COUNTRY is derived from the listing address; no address or e-mail is written.

import fs from 'node:fs';
import path from 'node:path';
import {
  RAW_DIR, OUT_DIR, CHART_COUNTRIES, SEARCH_COUNTRIES, COLLECTIONS, COLLECTION_LABEL, KEYWORDS, CHART_NUM, SEARCH_NUM,
  readJson, writeCsv, writeJsonAtomic, chartFile, searchFile, appFile, clean, log, ensureDir
} from './gp_common.mjs';
import { countryFromAddress } from './gp_country.mjs';
import { classifyApp, tierOf, loadOverrides, UNIVERSE_SEGMENTS, CORE_SEGMENTS, CURATED_MASSMARKET_PUBLISHERS } from './gp_classify.mjs';

ensureDir(OUT_DIR);
const AS_OF = '2026-12-11'; // collection date of this snapshot (used for update-recency fields)

// ---------------------------------------------------------------------------------------------------------
// 1. Charts
// ---------------------------------------------------------------------------------------------------------
const chartRows = [];
const logRows = [];
const chartDefs = [];
for (const country of CHART_COUNTRIES) for (const collection of COLLECTIONS) chartDefs.push({ scope: 'health_fitness', collection, country });
for (const collection of COLLECTIONS) chartDefs.push({ scope: 'overall', collection, country: 'us' });

const apps = new Map(); // appId -> accumulator
const acc = (appId) => {
  if (!apps.has(appId)) apps.set(appId, { app_id: appId, chart_ranks: {}, keyword_ranks: {}, seen_title: '', seen_developer: '', sources: new Set() });
  return apps.get(appId);
};

for (const def of chartDefs) {
  const c = readJson(chartFile(def.scope, def.collection, def.country));
  const label = COLLECTION_LABEL[def.collection];
  if (!c) {
    logRows.push({ type: 'chart', scope: def.scope, country: def.country, collection: label, keyword: '', requested: CHART_NUM, returned: '', status: 'missing', fetched_at_utc: '', note: 'no cache file' });
    continue;
  }
  logRows.push({ type: 'chart', scope: def.scope, country: def.country, collection: label, keyword: '', requested: c.num_requested, returned: c.count, status: c.status, fetched_at_utc: c.fetched_at, note: c.note || '' });
  c.results.forEach((r, i) => {
    const rank = i + 1;
    chartRows.push({ country: def.country, collection: label, scope: def.scope, rank, app_id: r.appId, title: clean(r.title), developer: clean(r.developer) });
    const a = acc(r.appId);
    a.chart_ranks[`${def.scope}|${label}|${def.country}`] = rank;
    a.sources.add(def.scope === 'health_fitness' ? 'hf_chart' : 'overall_chart');
    if (!a.seen_title || def.country === 'us') { a.seen_title = clean(r.title); a.seen_developer = clean(r.developer); }
  });
}
// Optional second chart snapshot (gp_01_fetch_charts.mjs --tag=recheck): logged only, as a stability check.
for (const def of chartDefs) {
  const a = readJson(chartFile(def.scope, def.collection, def.country));
  const b = readJson(chartFile(def.scope, def.collection, def.country, 'recheck'));
  if (!a || !b) continue;
  const ia = a.results.map((r) => r.appId);
  const ib = b.results.map((r) => r.appId);
  const top50 = ia.slice(0, 50).filter((x) => ib.slice(0, 50).includes(x)).length;
  const top10 = ia.slice(0, 10).filter((x) => ib.slice(0, 10).includes(x)).length;
  logRows.push({ type: 'chart_recheck', scope: def.scope, country: def.country, collection: COLLECTION_LABEL[def.collection], keyword: '', requested: b.num_requested, returned: b.count, status: b.status, fetched_at_utc: b.fetched_at, note: `second snapshot; first returned ${a.count}; shared apps in top 10: ${top10}/${Math.min(10, ia.length)}, in top 50: ${top50}/${Math.min(50, ia.length)}` });
}
const nCharts = writeCsv(path.join(OUT_DIR, 'gp_charts.csv'), ['country', 'collection', 'scope', 'rank', 'app_id', 'title', 'developer'], chartRows);

// ---------------------------------------------------------------------------------------------------------
// 2. Keyword rankings
// ---------------------------------------------------------------------------------------------------------
const kwRows = [];
const kwMeta = KEYWORDS.map((k) => ({ ...k }));
for (const country of SEARCH_COUNTRIES) {
  for (const k of kwMeta) {
    const s = readJson(searchFile(country, k.keyword));
    if (!s) {
      logRows.push({ type: 'search', scope: '', country, collection: '', keyword: k.keyword, requested: SEARCH_NUM, returned: '', status: 'missing', fetched_at_utc: '', note: 'no cache file' });
      continue;
    }
    k[`results_${country}`] = s.count;
    logRows.push({ type: 'search', scope: '', country, collection: '', keyword: k.keyword, requested: s.num_requested, returned: s.count, status: s.status, fetched_at_utc: s.fetched_at, note: s.count < SEARCH_NUM ? `store returned ${s.count} of ${SEARCH_NUM} requested` : '' });
    s.results.forEach((r, i) => {
      const rank = i + 1;
      kwRows.push({ country, keyword: k.keyword, rank, app_id: r.appId, title: clean(r.title), developer: clean(r.developer) });
      const a = acc(r.appId);
      (a.keyword_ranks[country] ||= {})[k.keyword] = rank;
      a.sources.add('keyword');
      if (!a.seen_title || country === 'us') { a.seen_title = clean(r.title); a.seen_developer = clean(r.developer); }
    });
  }
}
const nKw = writeCsv(path.join(OUT_DIR, 'gp_keyword_rankings.csv'), ['country', 'keyword', 'rank', 'app_id', 'title', 'developer'], kwRows);
writeCsv(path.join(OUT_DIR, 'gp_keywords.csv'), ['order', 'keyword', 'group', 'core', 'brand', ...SEARCH_COUNTRIES.map((c) => `results_${c}`)], kwMeta);
writeCsv(path.join(OUT_DIR, 'gp_collection_log.csv'), ['type', 'scope', 'country', 'collection', 'keyword', 'requested', 'returned', 'status', 'fetched_at_utc', 'note'], logRows);

// ---------------------------------------------------------------------------------------------------------
// 3. App master
// ---------------------------------------------------------------------------------------------------------
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
function isoFromReleased(s) {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(String(s || '').trim());
  if (!m || !MONTHS[m[1]]) return '';
  return `${m[3]}-${String(MONTHS[m[1]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}
const isoFromEpoch = (ms) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString().slice(0, 10) : '');
const daysBetween = (isoA, isoB) => (isoA && isoB ? Math.round((Date.parse(isoB) - Date.parse(isoA)) / 86400000) : '');
function parseIap(range) {
  if (!range) return { min: '', max: '' };
  const nums = [...String(range).matchAll(/(\d[\d,]*(?:\.\d+)?)/g)].map((m) => Number(m[1].replace(/,/g, '')));
  if (!nums.length) return { min: '', max: '' };
  return { min: Math.min(...nums), max: Math.max(...nums) };
}
const stripHtml = (s) => (s == null ? '' : String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim());

const kwInfo = new Map(KEYWORDS.map((k) => [k.keyword, k]));
const overrides = loadOverrides();
const master = [];
let nOk = 0;
let nNotFound = 0;
let nMissing = 0;
let nNoCountry = 0;

for (const a of [...apps.values()].sort((x, y) => x.app_id.localeCompare(y.app_id))) {
  const rec = fs.existsSync(appFile(a.app_id)) ? readJson(appFile(a.app_id)) : null;
  const d = rec && rec.status === 'ok' ? rec.data : null;
  if (d) nOk++; else if (rec && rec.status === 'not_found') nNotFound++; else nMissing++;
  const country = d ? countryFromAddress(d.developerLegalAddress || d.developerAddress) : null;
  if (d && !country) nNoCountry++;
  const iap = parseIap(d?.IAPRange);
  const releasedDate = isoFromReleased(d?.released);
  const updatedDate = isoFromEpoch(d?.updated);
  const cr = a.chart_ranks;
  const best = (scope, coll) => {
    let b = null;
    for (const c of CHART_COUNTRIES) {
      const r = cr[`${scope}|${coll}|${c}`];
      if (r && (!b || r < b.rank)) b = { rank: r, country: c };
    }
    return b;
  };
  const bFree = best('health_fitness', 'top_free');
  const bGross = best('health_fitness', 'top_grossing');
  const bPaid = best('health_fitness', 'top_paid');
  const us = a.keyword_ranks.us || {};
  const usEntries = Object.entries(us);
  const cnt = (ranks, pred) => Object.entries(ranks || {}).filter(([k, r]) => pred(kwInfo.get(k), r)).length;
  const bestKw = usEntries.sort((x, y) => x[1] - y[1] || kwInfo.get(x[0]).order - kwInfo.get(y[0]).order)[0];
  const anyTop10 = new Set();
  for (const c of SEARCH_COUNTRIES) for (const [k, r] of Object.entries(a.keyword_ranks[c] || {})) if (r <= 10) anyTop10.add(k);
  const anyGeneric = new Set();
  for (const c of SEARCH_COUNTRIES) for (const k of Object.keys(a.keyword_ranks[c] || {})) if (!kwInfo.get(k).brand) anyGeneric.add(k);

  const row = {
    app_id: a.app_id,
    title: clean(d?.title) || a.seen_title,
    developer: clean(d?.developer) || a.seen_developer,
    developer_id: d?.developerId ?? '',
    developer_country: country?.name ?? '',
    developer_country_iso2: country?.iso2 ?? '',
    genre: d?.genre ?? '',
    genre_id: d?.genreId ?? '',
    installs_bucket: d?.installs ?? '',
    min_installs: d?.minInstalls ?? '',
    max_installs: d?.maxInstalls ?? '',
    score: typeof d?.score === 'number' ? Math.round(d.score * 1000) / 1000 : '',
    ratings: d?.ratings ?? '',
    reviews: d?.reviews ?? '',
    hist_1: d?.histogram?.['1'] ?? '',
    hist_2: d?.histogram?.['2'] ?? '',
    hist_3: d?.histogram?.['3'] ?? '',
    hist_4: d?.histogram?.['4'] ?? '',
    hist_5: d?.histogram?.['5'] ?? '',
    free: d ? Boolean(d.free) || d.price === 0 : '', // a listing without a price block (pre-registration) is not a paid app
    price: d?.price ?? '',
    currency: d?.currency ?? '',
    offers_iap: d ? Boolean(d.offersIAP) : '',
    iap_range: d?.IAPRange ?? '',
    iap_min: iap.min,
    iap_max: iap.max,
    ad_supported: d ? Boolean(d.adSupported) : '',
    released: d?.released ?? '',
    released_date: releasedDate,
    updated_date: updatedDate,
    days_since_update: daysBetween(updatedDate, AS_OF),
    version: d?.version ?? '',
    content_rating: d?.contentRating ?? '',
    summary: clean(stripHtml(d?.summary)),
    // chart ranks
    hf_free_us: cr['health_fitness|top_free|us'] ?? '',
    hf_grossing_us: cr['health_fitness|top_grossing|us'] ?? '',
    hf_paid_us: cr['health_fitness|top_paid|us'] ?? '',
    best_hf_free_rank: bFree?.rank ?? '',
    best_hf_free_country: bFree?.country ?? '',
    best_hf_grossing_rank: bGross?.rank ?? '',
    best_hf_grossing_country: bGross?.country ?? '',
    best_hf_paid_rank: bPaid?.rank ?? '',
    best_hf_paid_country: bPaid?.country ?? '',
    hf_chart_lists: Object.keys(cr).filter((k) => k.startsWith('health_fitness|')).length,
    overall_free_us: cr['overall|top_free|us'] ?? '',
    overall_grossing_us: cr['overall|top_grossing|us'] ?? '',
    overall_paid_us: cr['overall|top_paid|us'] ?? '',
    // keyword visibility (US storefront unless stated; the store returned <= 30 results for all but one query)
    keywords_top3: cnt(us, (k, r) => r <= 3),
    keywords_top10: cnt(us, (k, r) => r <= 10),
    keywords_top50: cnt(us, (k, r) => r <= 50),
    keywords_top10_generic: cnt(us, (k, r) => r <= 10 && !k.brand),
    keywords_top10_core: cnt(us, (k, r) => r <= 10 && k.core),
    best_keyword_rank_us: bestKw ? bestKw[1] : '',
    best_keyword_us: bestKw ? bestKw[0] : '',
    keywords_top10_gb: cnt(a.keyword_ranks.gb, (k, r) => r <= 10),
    keywords_top10_au: cnt(a.keyword_ranks.au, (k, r) => r <= 10),
    keywords_top10_ca: cnt(a.keyword_ranks.ca, (k, r) => r <= 10),
    keywords_top10_de: cnt(a.keyword_ranks.de, (k, r) => r <= 10),
    keywords_top10_any_storefront: anyTop10.size,
    generic_keywords_ranked_any_storefront: anyGeneric.size,
    sources: [...a.sources].sort().join(';'),
    detail_status: rec ? rec.status : 'not_fetched',
    detail_country: rec?.detail_country ?? '',
    detail_fetched_at_utc: rec?.fetched_at ?? ''
  };
  const text = { description: stripHtml(d?.description), recent_changes: stripHtml(d?.recentChanges) };
  master.push({ row, text, chart_ranks: a.chart_ranks, keyword_ranks: a.keyword_ranks });
}

// ---- classification (two passes: the first finds high-volume home-workout publishers from the data) -------
const firstPass = master.map((m) => classifyApp({ ...m.row, ...m.text }, overrides, null));
const perDev = new Map();
master.forEach((m, i) => {
  const dev = m.row.developer.toLowerCase();
  if (!dev) return;
  const e = perDev.get(dev) || { developer: m.row.developer, apps: 0, massmarket: 0 };
  e.apps++;
  if (firstPass[i].segment === 'massmarket_home_workout') e.massmarket++;
  perDev.set(dev, e);
});
const hvp = new Set([...perDev.entries()].filter(([, e]) => e.massmarket >= 3).map(([dev]) => dev));
for (const m of master) {
  const cls = classifyApp({ ...m.row, ...m.text }, overrides, hvp);
  m.row.segment = cls.segment;
  m.row.subsegment = cls.subsegment;
  m.row.class_basis = cls.basis;
  m.row.in_universe = cls.in_universe;
  m.row.high_volume_publisher = hvp.has(m.row.developer.toLowerCase()) || CURATED_MASSMARKET_PUBLISHERS.test(m.row.developer);
  m.row.tier = cls.in_universe ? tierOf(m.row) : '';
}
const hvRows = [...perDev.values()].filter((e) => hvp.has(e.developer.toLowerCase()) || CURATED_MASSMARKET_PUBLISHERS.test(e.developer))
  .map((e) => ({ developer: e.developer, apps_in_dataset: e.apps, massmarket_apps_first_pass: e.massmarket, basis: [CURATED_MASSMARKET_PUBLISHERS.test(e.developer) ? 'curated_pattern' : '', hvp.has(e.developer.toLowerCase()) ? 'data_3plus_massmarket_apps' : ''].filter(Boolean).join('+') }))
  .sort((x, y) => y.apps_in_dataset - x.apps_in_dataset || x.developer.localeCompare(y.developer));
writeCsv(path.join(OUT_DIR, 'gp_high_volume_publishers.csv'), ['developer', 'apps_in_dataset', 'massmarket_apps_first_pass', 'basis'], hvRows);

const MASTER_COLS = Object.keys(master[0].row);
writeCsv(path.join(OUT_DIR, 'gp_apps_master.csv'), MASTER_COLS, master.map((m) => m.row));
// JSON: one app per line inside a regular JSON array (valid JSON, diff-friendly, compact).
const jsonLines = master.map((m) => JSON.stringify({ ...m.row, description: m.text.description, recent_changes: m.text.recent_changes, chart_ranks: m.chart_ranks, keyword_ranks: m.keyword_ranks }));
fs.writeFileSync(path.join(OUT_DIR, 'gp_apps_master.json'), '[\n' + jsonLines.join(',\n') + '\n]\n');

// ---------------------------------------------------------------------------------------------------------
// 4. Universe
// ---------------------------------------------------------------------------------------------------------
const TIER_ORDER = { 1: 1, 2: 2, 3: 3 };
const uni = master.map((m) => m.row).filter((r) => r.in_universe)
  .sort((x, y) => TIER_ORDER[x.tier] - TIER_ORDER[y.tier] || (Number(y.max_installs) || 0) - (Number(x.max_installs) || 0) || x.app_id.localeCompare(y.app_id))
  .map((r) => ({
    app_id: r.app_id,
    title: r.title,
    developer: r.developer,
    developer_country: r.developer_country,
    segment: r.segment,
    tier: r.tier,
    installs_bucket: r.installs_bucket,
    max_installs: r.max_installs,
    ratings: r.ratings,
    score: r.score,
    best_hf_free_rank: r.best_hf_free_rank,
    best_hf_free_country: r.best_hf_free_country,
    best_hf_grossing_rank: r.best_hf_grossing_rank,
    best_hf_grossing_country: r.best_hf_grossing_country,
    best_hf_paid_rank: r.best_hf_paid_rank,
    hf_free_us: r.hf_free_us,
    hf_grossing_us: r.hf_grossing_us,
    keywords_top10: r.keywords_top10,
    released: r.released_date,
    updated: r.updated_date,
    subsegment: r.subsegment,
    core_training_app: CORE_SEGMENTS.includes(r.segment),
    free: r.free,
    offers_iap: r.offers_iap,
    ad_supported: r.ad_supported
  }));
writeCsv(path.join(OUT_DIR, 'gp_universe.csv'), Object.keys(uni[0]), uni);

const bad = uni.filter((u) => !UNIVERSE_SEGMENTS.includes(u.segment));
log(`charts rows ${nCharts}; keyword rows ${nKw}; apps ${master.length} (details ok ${nOk}, not found ${nNotFound}, not fetched ${nMissing}; no country ${nNoCountry}); universe ${uni.length}${bad.length ? ` — ${bad.length} rows with invalid segment!` : ''}`);
for (const f of fs.readdirSync(OUT_DIR)) log(`  ${f}: ${(fs.statSync(path.join(OUT_DIR, f)).size / 1048576).toFixed(2)} MB`);
