// gp_04_build_datasets.mjs — turn the raw Google Play cache into the derived datasets in ../android/.
//
// Outputs (all UTF-8, LF, header row; every file < 15 MB):
//   gp_charts.csv               country, collection, scope, rank, app_id, title, developer
//   gp_keyword_rankings.csv     country, keyword, rank, app_id, title, developer
//   gp_keywords.csv             keyword list with analyst group / core / brand flags and results returned per storefront
//   gp_collection_log.csv       one row per chart / search call: what was requested, what the store returned, UTC timestamp
//   gp_apps_master.csv / .json  one record per unique app (listing fields, chart ranks, keyword visibility, classification)
//   gp_universe.csv             apps relevant to gym / strength / workout training with segment + tier
//   gp_high_volume_publishers.csv  publishers treated as high-volume home-workout publishers (curated + data-driven)
//   gp_data_dictionary.csv      meaning of every column in the master, universe, chart and keyword files
//
// Usage:  node gp_04_build_datasets.mjs
//
// Privacy: only the developer's COUNTRY is derived from the listing address; no address or e-mail is written.
// E-mail addresses that developers typed into descriptions / release notes are replaced by "[email removed]".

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
const stripHtml = (s) => (s == null ? '' : String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email removed]').trim());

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
  // the raw cache stores the derived country only (contact fields are removed at fetch time); older cache
  // files that still carry an address are handled by the fallback
  const country = d ? (Object.prototype.hasOwnProperty.call(d, 'developerCountry') ? d.developerCountry : countryFromAddress(d.developerLegalAddress || d.developerAddress)) : null;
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

// ---------------------------------------------------------------------------------------------------------
// 5. Data dictionary (column meanings for the files above)
// ---------------------------------------------------------------------------------------------------------
const DICT = {
  app_id: 'Google Play package name',
  title: 'listing title (US storefront, English) or chart / search title when no listing was fetched',
  developer: 'developer display name on the listing',
  developer_id: 'developer id from the listing developer link (numeric id or URL-encoded name)',
  developer_country: 'country derived from the public listing address (analyst-derived; no address or e-mail is stored)',
  developer_country_iso2: 'ISO 3166-1 alpha-2 code of developer_country',
  genre: 'store genre name', genre_id: 'store genre id',
  installs_bucket: 'store-reported install label, e.g. 5,000,000+', min_installs: 'lower bound of the install label',
  max_installs: 'store-reported install counter embedded in the listing (lifetime, worldwide)',
  score: 'average rating shown in the US storefront (3 decimals)', ratings: 'store-reported number of ratings (same value in every storefront)',
  reviews: 'store-reported number of written reviews (US storefront)',
  hist_1: 'ratings histogram: 1-star count (US storefront distribution scaled to ratings)', hist_2: '2-star count', hist_3: '3-star count', hist_4: '4-star count', hist_5: '5-star count',
  free: 'true when the listing price is 0', price: 'upfront price (currency column)', currency: 'currency of price / IAP range (USD unless detail_country is not us)',
  offers_iap: 'listing declares in-app purchases', iap_range: 'IAP price range text from the listing', iap_min: 'lowest number in iap_range', iap_max: 'highest number in iap_range',
  ad_supported: 'listing carries the "Contains ads" flag', released: 'release date text on the listing', released_date: 'release date as YYYY-MM-DD (blank when the listing shows none)',
  updated_date: 'last update date as YYYY-MM-DD', days_since_update: 'days between updated_date and 2026-12-11', version: 'current version text (VARY = varies with device)',
  content_rating: 'content rating label', summary: 'short description', description: 'full description (JSON only; e-mail strings replaced by [email removed])', recent_changes: 'release notes (JSON only)',
  hf_free_us: 'rank on the US Health & Fitness top free chart (blank = not in the returned list)', hf_grossing_us: 'rank on the US H&F top grossing chart', hf_paid_us: 'rank on the US H&F top paid chart (the store returned only 2 apps)',
  best_hf_free_rank: 'best H&F top free rank across us, gb, au, ca, de, in, br', best_hf_free_country: 'storefront of best_hf_free_rank',
  best_hf_grossing_rank: 'best H&F top grossing rank across the seven storefronts', best_hf_grossing_country: 'storefront of best_hf_grossing_rank',
  best_hf_paid_rank: 'best H&F top paid rank (only us and in returned any apps)', best_hf_paid_country: 'storefront of best_hf_paid_rank',
  hf_chart_lists: 'number of H&F chart lists (storefront x collection) the app appears on', overall_free_us: 'rank on the overall US top free chart', overall_grossing_us: 'rank on the overall US top grossing chart', overall_paid_us: 'rank on the overall US top paid chart',
  keywords_top3: 'number of the 67 keywords with US rank <= 3', keywords_top10: 'number of the 67 keywords with US rank <= 10',
  keywords_top50: 'number of the 67 keywords for which the app was returned in the US at all (the store returned <= 30 results for all but one query, so this is NOT a true top-50 count)',
  keywords_top10_generic: 'US top-10 count over the 59 non-brand keywords', keywords_top10_core: 'US top-10 count over the core keywords flagged in gp_keywords.csv',
  best_keyword_rank_us: 'best US rank over all keywords', best_keyword_us: 'keyword of best_keyword_rank_us',
  keywords_top10_gb: 'top-10 count in the GB storefront', keywords_top10_au: 'top-10 count in the AU storefront', keywords_top10_ca: 'top-10 count in the CA storefront', keywords_top10_de: 'top-10 count in the DE storefront (English keywords)',
  keywords_top10_any_storefront: 'distinct keywords with rank <= 10 in at least one of us, gb, au, ca, de', generic_keywords_ranked_any_storefront: 'distinct non-brand keywords for which the app was returned in any storefront',
  sources: 'how the app entered the dataset: hf_chart, overall_chart, keyword', detail_status: 'ok | not_found | not_fetched', detail_country: 'storefront that served the listing (us unless the US storefront returned 404)', detail_fetched_at_utc: 'UTC time the listing was fetched',
  segment: 'analyst segment (ten universe segments or out_of_scope)', subsegment: 'finer analyst label', class_basis: 'rule that decided the segment (level:rule) or manual_override',
  in_universe: 'true when the app is in gp_universe.csv', high_volume_publisher: 'developer flagged as high-volume home-workout publisher (see gp_high_volume_publishers.csv)', tier: '1 = clear leader, 2 = established, 3 = long tail (universe apps only; analyst rule in gp_classify.mjs)',
  chart_ranks: 'JSON only: {scope|collection|country: rank}', keyword_ranks: 'JSON only: {country: {keyword: rank}}',
  // universe-only names
  released: 'release date as YYYY-MM-DD in gp_universe.csv (text form in gp_apps_master.csv)', updated: 'last update date as YYYY-MM-DD (gp_universe.csv)', core_training_app: 'true for the five consumer training segments (tracker, AI planner, programs, home workout, niche)'
};
const dictRows = [];
for (const c of [...MASTER_COLS, 'description', 'recent_changes', 'chart_ranks', 'keyword_ranks']) dictRows.push({ file: 'gp_apps_master.csv / .json', column: c, description: c === 'released' ? 'release date text on the listing' : DICT[c] || '' });
for (const c of Object.keys(uni[0])) dictRows.push({ file: 'gp_universe.csv', column: c, description: DICT[c] || '' });
for (const [c, d] of [['country', 'storefront (gl) code'], ['collection', 'top_free | top_paid | top_grossing'], ['scope', 'health_fitness | overall'], ['rank', 'position in the list returned by the store, 1 = top'], ['app_id', DICT.app_id], ['title', 'title as shown in the chart response'], ['developer', 'developer as shown in the chart response']]) dictRows.push({ file: 'gp_charts.csv', column: c, description: d });
for (const [c, d] of [['country', 'storefront (gl) code'], ['keyword', 'search term (see gp_keywords.csv)'], ['rank', 'position in the web search result list, 1 = top'], ['app_id', DICT.app_id], ['title', 'title as shown in the search response'], ['developer', 'developer as shown in the search response']]) dictRows.push({ file: 'gp_keyword_rankings.csv', column: c, description: d });
writeCsv(path.join(OUT_DIR, 'gp_data_dictionary.csv'), ['file', 'column', 'description'], dictRows);
const undocumented = dictRows.filter((r) => !r.description).map((r) => `${r.file}:${r.column}`);
if (undocumented.length) log(`data dictionary: no description for ${undocumented.join(', ')}`);

const bad = uni.filter((u) => !UNIVERSE_SEGMENTS.includes(u.segment));
log(`charts rows ${nCharts}; keyword rows ${nKw}; apps ${master.length} (details ok ${nOk}, not found ${nNotFound}, not fetched ${nMissing}; no country ${nNoCountry}); universe ${uni.length}${bad.length ? ` — ${bad.length} rows with invalid segment!` : ''}`);
for (const f of fs.readdirSync(OUT_DIR)) log(`  ${f}: ${(fs.statSync(path.join(OUT_DIR, f)).size / 1048576).toFixed(2)} MB`);
