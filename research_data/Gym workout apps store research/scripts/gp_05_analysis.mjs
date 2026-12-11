// gp_05_analysis.mjs — summary statistics for the Google Play gym / strength landscape notes.
//
// Reads the derived datasets written by gp_04_build_datasets.mjs and writes, into ../android/:
//   gp_chart_composition.csv        share of each H&F chart's top 50 / 100 / 200 by app class
//   gp_charts_top50_classified.csv  top 50 of every H&F chart with segment labels
//   gp_keyword_top10.csv            top 10 per keyword and storefront with segment labels
//   gp_newcomers.csv                universe apps first released on/after 2025-01-01 that chart or rank
//   gp_universe_stats.json          every aggregate quoted in the notes (distributions, cohorts, concentration ...)
//   gp_android_vs_ios_match.csv     (only if ../ios/ios_apps_master.csv exists) cross-platform presence check
// and prints markdown tables to stdout (used when drafting the notes).
//
// Usage:  node gp_05_analysis.mjs [--md=/path/to/tables.md]
//
// Store-reported numbers (installs, ratings, scores) are passed through unchanged; classes, tiers and the
// cross-platform match are the analyst's inference.

import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR, CHART_COUNTRIES, SEARCH_COUNTRIES, KEYWORDS, readCsv, writeCsv, writeJsonAtomic } from './gp_common.mjs';
import { CORE_SEGMENTS, UNIVERSE_SEGMENTS } from './gp_classify.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const AS_OF = '2026-12-11';
const M = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'gp_apps_master.json'), 'utf8'));
const byId = new Map(M.map((a) => [a.app_id, a]));
const charts = readCsv(path.join(OUT_DIR, 'gp_charts.csv')).map((r) => ({ ...r, rank: Number(r.rank) }));
const kwRows = readCsv(path.join(OUT_DIR, 'gp_keyword_rankings.csv')).map((r) => ({ ...r, rank: Number(r.rank) }));
const log = readCsv(path.join(OUT_DIR, 'gp_collection_log.csv'));
const out = [];
const md = (s = '') => out.push(s);
const num = (v) => (v === '' || v == null ? null : Number(v));
const fmtN = (n) => (n == null ? '–' : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
const median = (arr) => { const s = arr.filter((x) => x != null).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const quant = (arr, q) => { const s = arr.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : null; };
const sum = (arr) => arr.reduce((a, b) => a + (b || 0), 0);
const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const table = (head, rows) => { md(`| ${head.join(' | ')} |`); md(`|${head.map(() => '---').join('|')}|`); rows.forEach((r) => md(`| ${r.join(' | ')} |`)); md(); };
const stats = { as_of: AS_OF, generated_from: 'gp_apps_master.json / gp_charts.csv / gp_keyword_rankings.csv' };

// ---------------------------------------------------------------------------------------------------------
// App classes used for chart composition (every app in the master has a segment, in the universe or not)
// ---------------------------------------------------------------------------------------------------------
const CLASS_ORDER = ['gym_strength', 'home_workout', 'gym_chain_club', 'wearable_platform_equipment', 'nutrition_diet', 'running_walking_outdoor', 'yoga_pilates_other_exercise', 'mind_sleep', 'health_medical', 'non_fitness'];
function chartClass(a) {
  if (!a) return 'non_fitness';
  switch (a.segment) {
    case 'strength_tracker': case 'ai_planner': case 'programs_coaching': case 'niche_discipline': return 'gym_strength';
    case 'massmarket_home_workout': return 'home_workout';
    case 'gym_chain_member': case 'coaching_platform_b2b': return 'gym_chain_club';
    case 'wearable_platform_equipment': return 'wearable_platform_equipment';
    case 'nutrition_adjacent': return 'nutrition_diet';
    case 'other_fitness': return ['running', 'walking_steps', 'cycling', 'outdoor_sports'].includes(a.subsegment) ? 'running_walking_outdoor' : 'yoga_pilates_other_exercise';
    default: return a.subsegment === 'meditation_sleep_mental' ? 'mind_sleep' : a.subsegment === 'non_fitness' ? 'non_fitness' : 'health_medical';
  }
}

// ---- 1. collection summary -------------------------------------------------------------------------------
md('## Collection summary');
const chartLog = log.filter((r) => r.type === 'chart');
table(['scope', 'collection', ...CHART_COUNTRIES], ['top_free', 'top_paid', 'top_grossing'].map((c) => ['health_fitness', c, ...CHART_COUNTRIES.map((cc) => chartLog.find((r) => r.scope === 'health_fitness' && r.collection === c && r.country === cc)?.returned ?? '–')]));
table(['scope', 'collection', 'us'], ['top_free', 'top_paid', 'top_grossing'].map((c) => ['overall', c, chartLog.find((r) => r.scope === 'overall' && r.collection === c)?.returned ?? '–']));
const searchLog = log.filter((r) => r.type === 'search');
stats.search_results_returned = Object.fromEntries(SEARCH_COUNTRIES.map((c) => { const v = searchLog.filter((r) => r.country === c).map((r) => Number(r.returned)); return [c, { queries: v.length, rows: sum(v), min: Math.min(...v), median: median(v), max: Math.max(...v), under_20: v.filter((x) => x < 20).length, exactly_20: v.filter((x) => x === 20).length, at_least_29: v.filter((x) => x >= 29).length }]; }));
md('Search results returned per query: ' + JSON.stringify(stats.search_results_returned));
const times = log.map((r) => r.fetched_at_utc).filter(Boolean).sort();
stats.collection_window_utc = { first: times[0], last: times[times.length - 1], details_first: M.map((a) => a.detail_fetched_at_utc).filter(Boolean).sort()[0], details_last: M.map((a) => a.detail_fetched_at_utc).filter(Boolean).sort().pop() };
stats.apps = { unique: M.length, details_ok: M.filter((a) => a.detail_status === 'ok').length, not_found: M.filter((a) => a.detail_status !== 'ok').map((a) => a.app_id), detail_from_non_us_storefront: M.filter((a) => a.detail_country && a.detail_country !== 'us').map((a) => `${a.app_id}:${a.detail_country}`), on_hf_charts: M.filter((a) => a.hf_chart_lists > 0).length, in_keyword_results: M.filter((a) => Object.keys(a.keyword_ranks).length > 0).length, universe: M.filter((a) => a.in_universe).length };
md(); md(JSON.stringify(stats.collection_window_utc)); md(JSON.stringify(stats.apps)); md();

// ---- 2. chart composition --------------------------------------------------------------------------------
const compRows = [];
const hfCharts = charts.filter((r) => r.scope === 'health_fitness');
stats.chart_composition = {};
for (const country of CHART_COUNTRIES) {
  for (const coll of ['top_free', 'top_grossing', 'top_paid']) {
    const list = hfCharts.filter((r) => r.country === country && r.collection === coll).sort((a, b) => a.rank - b.rank);
    if (!list.length) continue;
    for (const n of [10, 25, 50, 100, 200]) {
      const sl = list.slice(0, n);
      const counts = Object.fromEntries(CLASS_ORDER.map((c) => [c, 0]));
      sl.forEach((r) => { counts[chartClass(byId.get(r.app_id))]++; });
      for (const c of CLASS_ORDER) compRows.push({ country, collection: coll, top_n: n, apps_in_slice: sl.length, class: c, apps: counts[c], share_pct: Math.round((1000 * counts[c]) / sl.length) / 10 });
      (stats.chart_composition[`${country}|${coll}`] ||= {})[n] = { apps_in_slice: sl.length, ...counts };
    }
  }
}
writeCsv(path.join(OUT_DIR, 'gp_chart_composition.csv'), ['country', 'collection', 'top_n', 'apps_in_slice', 'class', 'apps', 'share_pct'], compRows);

md('## Chart composition (apps in slice by class)');
for (const coll of ['top_free', 'top_grossing']) {
  for (const n of [50, 100, 200]) {
    md(`**${coll}, top ${n}** (count of apps; slice size in brackets when the store returned fewer)`);
    table(['country', 'slice', ...CLASS_ORDER.map((c) => c.replace(/_/g, ' '))], CHART_COUNTRIES.map((cc) => { const s = stats.chart_composition[`${cc}|${coll}`]?.[n]; return s ? [cc, s.apps_in_slice, ...CLASS_ORDER.map((c) => s[c])] : [cc, '–']; }));
  }
}

// top-50 classified file
const top50 = hfCharts.filter((r) => r.rank <= 50).map((r) => { const a = byId.get(r.app_id); return { country: r.country, collection: r.collection, rank: r.rank, app_id: r.app_id, title: a?.title ?? r.title, developer: a?.developer ?? r.developer, developer_country: a?.developer_country ?? '', chart_class: chartClass(a), segment: a?.segment ?? '', subsegment: a?.subsegment ?? '', in_universe: a?.in_universe ?? false, max_installs: a?.max_installs ?? '', released_date: a?.released_date ?? '' }; })
  .sort((x, y) => CHART_COUNTRIES.indexOf(x.country) - CHART_COUNTRIES.indexOf(y.country) || x.collection.localeCompare(y.collection) || x.rank - y.rank);
writeCsv(path.join(OUT_DIR, 'gp_charts_top50_classified.csv'), Object.keys(top50[0]), top50);

const TRAIN = new Set(['gym_strength', 'home_workout']);
md('## Training apps on each H&F chart (gym_strength + home_workout), with ranks');
for (const coll of ['top_free', 'top_grossing']) {
  for (const cc of CHART_COUNTRIES) {
    const list = hfCharts.filter((r) => r.country === cc && r.collection === coll && r.rank <= 50 && TRAIN.has(chartClass(byId.get(r.app_id)))).sort((a, b) => a.rank - b.rank);
    md(`- ${cc} ${coll} top 50 (${list.length}): ` + list.map((r) => `#${r.rank} ${short(byId.get(r.app_id).title, 28)} [${byId.get(r.app_id).segment.replace('massmarket_home_workout', 'home').replace('strength_tracker', 'tracker').replace('programs_coaching', 'programs').replace('niche_discipline', 'niche').replace('ai_planner', 'ai')}]`).join('; '));
  }
}
md();
md('## Top 25 of the US H&F charts');
for (const coll of ['top_free', 'top_grossing']) {
  const list = hfCharts.filter((r) => r.country === 'us' && r.collection === coll && r.rank <= 25).sort((a, b) => a.rank - b.rank);
  md(`- us ${coll}: ` + list.map((r) => `${r.rank} ${short(byId.get(r.app_id).title, 26)} (${chartClass(byId.get(r.app_id)).replace(/_/g, ' ')})`).join('; '));
}
md('- us top_paid (all returned): ' + hfCharts.filter((r) => r.country === 'us' && r.collection === 'top_paid').map((r) => `${r.rank} ${r.title}`).join('; '));
md('- in top_paid (all returned): ' + hfCharts.filter((r) => r.country === 'in' && r.collection === 'top_paid').map((r) => `${r.rank} ${r.title}`).join('; '));
const overall = charts.filter((r) => r.scope === 'overall');
md('- H&F-genre apps on overall US charts: ' + ['top_free', 'top_paid', 'top_grossing'].map((c) => `${c}: ` + (overall.filter((r) => r.collection === c && byId.get(r.app_id)?.genre_id === 'HEALTH_AND_FITNESS').sort((a, b) => a.rank - b.rank).map((r) => `#${r.rank} ${short(byId.get(r.app_id).title, 26)} [${byId.get(r.app_id).segment}]`).join('; ') || 'none')).join(' || '));
stats.overall_us_hf_apps = Object.fromEntries(['top_free', 'top_paid', 'top_grossing'].map((c) => [c, overall.filter((r) => r.collection === c && byId.get(r.app_id)?.genre_id === 'HEALTH_AND_FITNESS').map((r) => ({ rank: r.rank, app_id: r.app_id, title: byId.get(r.app_id).title, segment: byId.get(r.app_id).segment }))]));
md();

// ---- 3. keywords -----------------------------------------------------------------------------------------
const kwTop10 = kwRows.filter((r) => r.rank <= 10).map((r) => { const a = byId.get(r.app_id); const k = KEYWORDS.find((x) => x.keyword === r.keyword); return { country: r.country, keyword: r.keyword, keyword_group: k.group, core: k.core, brand: k.brand, rank: r.rank, app_id: r.app_id, title: a?.title ?? r.title, developer: a?.developer ?? r.developer, segment: a?.segment ?? '', max_installs: a?.max_installs ?? '', released_date: a?.released_date ?? '' }; });
writeCsv(path.join(OUT_DIR, 'gp_keyword_top10.csv'), Object.keys(kwTop10[0]), kwTop10);
const NOTE_KW = ['gym workout', 'gym', 'workout', 'workout tracker', 'gym log', 'weight lifting', 'strength training', 'workout planner', 'workout app', 'bodybuilding', 'personal trainer', 'ai workout'];
md('## Top 10 per core keyword (US)');
table(['keyword (n returned)', ...Array.from({ length: 10 }, (_, i) => String(i + 1))], NOTE_KW.map((k) => { const l = kwRows.filter((r) => r.country === 'us' && r.keyword === k).sort((a, b) => a.rank - b.rank); return [`${k} (${l.length})`, ...Array.from({ length: 10 }, (_, i) => (l[i] ? short((byId.get(l[i].app_id)?.title ?? l[i].title).split(/[:\-–|・]/)[0].trim() || l[i].title, 22) : '–'))]; }));

md('## Broadest keyword visibility (US; 67 keywords, 59 generic)');
const vis = M.filter((a) => a.keywords_top50 > 0).sort((a, b) => b.keywords_top10 - a.keywords_top10 || b.keywords_top3 - a.keywords_top3 || b.keywords_top50 - a.keywords_top50);
table(['#', 'app', 'developer', 'segment', 'kw #1', 'kw top3', 'kw top10', 'kw ranked', 'top10 generic', 'top10 GB', 'top10 AU', 'installs'], vis.slice(0, 30).map((a, i) => [i + 1, short(a.title, 30), short(a.developer, 18), a.segment, Object.values(a.keyword_ranks.us || {}).filter((r) => r === 1).length, a.keywords_top3, a.keywords_top10, a.keywords_top50, a.keywords_top10_generic, a.keywords_top10_gb, a.keywords_top10_au, fmtN(num(a.max_installs))]));
stats.keyword_visibility_top30_us = vis.slice(0, 30).map((a) => ({ app_id: a.app_id, title: a.title, segment: a.segment, kw_rank1: Object.values(a.keyword_ranks.us || {}).filter((r) => r === 1).length, kw_top3: a.keywords_top3, kw_top10: a.keywords_top10, kw_ranked: a.keywords_top50, kw_top10_generic: a.keywords_top10_generic }));
// share of all US top-10 slots by segment and by developer
const usTop10 = kwRows.filter((r) => r.country === 'us' && r.rank <= 10 && !KEYWORDS.find((k) => k.keyword === r.keyword).brand);
const slotSeg = {}; const slotDev = {};
usTop10.forEach((r) => { const a = byId.get(r.app_id); slotSeg[a.segment] = (slotSeg[a.segment] || 0) + 1; slotDev[a.developer] = (slotDev[a.developer] || 0) + 1; });
stats.us_generic_top10_slots = { total: usTop10.length, by_segment: slotSeg, by_developer_top15: Object.entries(slotDev).sort((a, b) => b[1] - a[1]).slice(0, 15) };
md('US generic-keyword top-10 slots: ' + usTop10.length + ' — by segment: ' + Object.entries(slotSeg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${pct(v, usTop10.length)})`).join(', '));
md('by developer: ' + stats.us_generic_top10_slots.by_developer_top15.map(([k, v]) => `${k} ${v}`).join(', '));
md();

md('## Brand terms (US): rank of the brand owner and other apps in the top 10');
const BRAND_OWNER = { strong: 'io.strongapp.strong', hevy: 'com.hevy', fitbod: 'com.fitbod.fitbod', jefit: 'je.fit', stronglifts: 'com.stronglifts.app', boostcamp: 'com.bpmhealth.boostcamp', caliber: 'com.caliberfitness.app', ladder: null };
stats.brand_terms = {};
for (const country of ['us', 'gb', 'au']) {
  const rows = [];
  for (const [kw, owner] of Object.entries(BRAND_OWNER)) {
    const l = kwRows.filter((r) => r.country === country && r.keyword === kw).sort((a, b) => a.rank - b.rank);
    const ownerRank = owner ? l.find((r) => r.app_id === owner)?.rank ?? 'not returned' : 'n/a (app not found on Play)';
    const others = l.filter((r) => r.rank <= 10 && r.app_id !== owner);
    rows.push([kw, l.length, ownerRank, others.map((r) => `${r.rank} ${short((byId.get(r.app_id)?.title ?? r.title).split(/[:\-–|・]/)[0].trim(), 20)}`).join('; ')]);
    (stats.brand_terms[country] ||= {})[kw] = { returned: l.length, owner_rank: ownerRank, top10_others: others.map((r) => ({ rank: r.rank, app_id: r.app_id, title: byId.get(r.app_id)?.title ?? r.title, segment: byId.get(r.app_id)?.segment })) };
  }
  if (country === 'us') table(['brand term', 'n', 'owner rank', 'other apps in top 10'], rows);
}
const conquest = {};
for (const [kw, owner] of Object.entries(BRAND_OWNER)) kwRows.filter((r) => r.country === 'us' && r.keyword === kw && r.rank <= 10 && r.app_id !== owner).forEach((r) => { (conquest[r.app_id] ||= []).push(`${kw}#${r.rank}`); });
const conquestRows = Object.entries(conquest).filter(([id]) => UNIVERSE_SEGMENTS.includes(byId.get(id)?.segment)).sort((a, b) => b[1].length - a[1].length).slice(0, 15);
md('Apps in the US top 10 of the most competitor brand terms: ' + conquestRows.map(([id, l]) => `${short(byId.get(id).title, 26)} (${l.length}: ${l.join(', ')})`).join('; '));
stats.brand_term_conquest_us = conquestRows.map(([id, l]) => ({ app_id: id, title: byId.get(id).title, terms: l }));
md();

// ---- 4. universe statistics ------------------------------------------------------------------------------
const U = M.filter((a) => a.in_universe);
const CORE = U.filter((a) => CORE_SEGMENTS.includes(a.segment));
const STRENGTH = U.filter((a) => ['strength_tracker', 'ai_planner', 'programs_coaching', 'niche_discipline'].includes(a.segment));
const INST_BUCKETS = [['<10k', 0, 1e4], ['10k–100k', 1e4, 1e5], ['100k–1M', 1e5, 1e6], ['1M–10M', 1e6, 1e7], ['10M–100M', 1e7, 1e8], ['100M+', 1e8, Infinity]];
const RAT_BUCKETS = [['none shown', -1, 0.5], ['<1k', 0.5, 1e3], ['1k–10k', 1e3, 1e4], ['10k–100k', 1e4, 1e5], ['100k–1M', 1e5, 1e6], ['1M+', 1e6, Infinity]];
const IAP_BUCKETS = [['<$10', 0, 10], ['$10–29.99', 10, 30], ['$30–59.99', 30, 60], ['$60–99.99', 60, 100], ['$100–199.99', 100, 200], ['$200+', 200, Infinity]];
const daysSince = (iso) => (iso ? Math.round((Date.parse(AS_OF) - Date.parse(iso)) / 86400000) : null);
function describe(rows) {
  const inst = rows.map((a) => num(a.max_installs));
  const rat = rows.map((a) => num(a.ratings) ?? 0);
  const withRat = rows.filter((a) => num(a.ratings) > 0);
  const hist = [1, 2, 3, 4, 5].map((s) => sum(withRat.map((a) => num(a[`hist_${s}`]))));
  const histTotal = sum(hist);
  const usd = rows.filter((a) => a.detail_country === 'us');
  const iapRows = usd.filter((a) => a.offers_iap && num(a.iap_max) != null);
  const rpi = rows.filter((a) => num(a.ratings) > 0 && num(a.max_installs) >= 10000).map((a) => num(a.ratings) / num(a.max_installs));
  const upd = rows.map((a) => daysSince(a.updated_date)).filter((x) => x != null);
  const years = {};
  rows.forEach((a) => { const y = a.released_date ? a.released_date.slice(0, 4) : 'unknown'; years[y] = (years[y] || 0) + 1; });
  const bucket = (vals, defs) => Object.fromEntries(defs.map(([name, lo, hi]) => [name, vals.filter((v) => v != null && v >= lo && v < hi).length]));
  return {
    apps: rows.length,
    tiers: { 1: rows.filter((a) => a.tier === 1).length, 2: rows.filter((a) => a.tier === 2).length, 3: rows.filter((a) => a.tier === 3).length },
    installs: { sum_max_installs: sum(inst), median: median(inst), p75: quant(inst, 0.75), p90: quant(inst, 0.9), buckets: bucket(inst, INST_BUCKETS), top10_share_of_sum: Math.round((1000 * sum(inst.filter((x) => x != null).sort((a, b) => b - a).slice(0, 10))) / sum(inst)) / 10 },
    ratings: { apps_with_ratings: withRat.length, sum: sum(rat), median_all: median(rat), median_rated: median(withRat.map((a) => num(a.ratings))), buckets: bucket(rat, RAT_BUCKETS) },
    score: { apps_with_score: rows.filter((a) => num(a.score) > 0).length, mean: Math.round((1000 * sum(rows.filter((a) => num(a.score) > 0).map((a) => num(a.score)))) / Math.max(1, rows.filter((a) => num(a.score) > 0).length)) / 1000, median: median(rows.filter((a) => num(a.score) > 0).map((a) => num(a.score))), ratings_weighted_mean: Math.round((1000 * sum(withRat.map((a) => num(a.score) * num(a.ratings)))) / Math.max(1, sum(withRat.map((a) => num(a.ratings))))) / 1000, share_4_5_plus: Math.round((1000 * rows.filter((a) => num(a.score) >= 4.5).length) / Math.max(1, rows.filter((a) => num(a.score) > 0).length)) / 10, share_below_4: Math.round((1000 * rows.filter((a) => num(a.score) > 0 && num(a.score) < 4).length) / Math.max(1, rows.filter((a) => num(a.score) > 0).length)) / 10 },
    histogram_share_pct: Object.fromEntries([1, 2, 3, 4, 5].map((s, i) => [s, histTotal ? Math.round((1000 * hist[i]) / histTotal) / 10 : null])),
    ratings_per_install: { apps: rpi.length, median: median(rpi), p25: quant(rpi, 0.25), p75: quant(rpi, 0.75), aggregate: sum(rows.filter((a) => num(a.max_installs) >= 10000).map((a) => num(a.ratings))) / sum(rows.filter((a) => num(a.max_installs) >= 10000).map((a) => num(a.max_installs))) },
    monetisation: { free: rows.filter((a) => a.free === true).length, paid_upfront: rows.filter((a) => a.free === false).length, offers_iap: rows.filter((a) => a.offers_iap === true).length, ad_supported: rows.filter((a) => a.ad_supported === true).length, ads_and_iap: rows.filter((a) => a.ad_supported === true && a.offers_iap === true).length, no_ads_no_iap_free: rows.filter((a) => a.free === true && !a.ad_supported && !a.offers_iap).length, paid_prices_usd: usd.filter((a) => a.free === false).map((a) => num(a.price)).sort((a, b) => a - b) },
    iap_usd: { apps: iapRows.length, median_min: median(iapRows.map((a) => num(a.iap_min))), median_max: median(iapRows.map((a) => num(a.iap_max))), p25_max: quant(iapRows.map((a) => num(a.iap_max)), 0.25), p75_max: quant(iapRows.map((a) => num(a.iap_max)), 0.75), max_buckets: bucket(iapRows.map((a) => num(a.iap_max)), IAP_BUCKETS) },
    release_years: years,
    update_recency: { apps_with_date: upd.length, within_30d: upd.filter((d) => d <= 30).length, within_90d: upd.filter((d) => d <= 90).length, within_365d: upd.filter((d) => d <= 365).length, older_than_2y: upd.filter((d) => d > 730).length }
  };
}
stats.universe = { all: describe(U), core_training: describe(CORE), strength_core: describe(STRENGTH), by_segment: Object.fromEntries(UNIVERSE_SEGMENTS.map((s) => [s, describe(U.filter((a) => a.segment === s))])) };
stats.universe.definition = { core_training: CORE_SEGMENTS, strength_core: ['strength_tracker', 'ai_planner', 'programs_coaching', 'niche_discipline'] };

md('## Universe by segment');
table(['segment', 'apps', 'T1', 'T2', 'T3', 'sum max installs', 'median installs', 'median ratings (rated apps)', 'mean score', 'ad-supported', 'offers IAP', 'paid upfront', 'updated ≤90d', 'released 2025+'], [...UNIVERSE_SEGMENTS.map((s) => [s, stats.universe.by_segment[s]]), ['CORE (5 consumer training segments)', stats.universe.core_training], ['STRENGTH CORE (tracker+AI+programs+niche)', stats.universe.strength_core], ['ALL', stats.universe.all]].map(([s, d]) => [s, d.apps, d.tiers[1], d.tiers[2], d.tiers[3], fmtN(d.installs.sum_max_installs), fmtN(d.installs.median), fmtN(d.ratings.median_rated), d.score.mean, pct(d.monetisation.ad_supported, d.apps), pct(d.monetisation.offers_iap, d.apps), d.monetisation.paid_upfront, pct(d.update_recency.within_90d, d.update_recency.apps_with_date), (d.release_years['2025'] || 0) + (d.release_years['2026'] || 0)]));
for (const [name, d] of [['CORE', stats.universe.core_training], ['STRENGTH CORE', stats.universe.strength_core], ['ALL', stats.universe.all]]) {
  md(`**${name}** installs buckets ${JSON.stringify(d.installs.buckets)}; top-10 share of summed installs ${d.installs.top10_share_of_sum}%; p75 ${fmtN(d.installs.p75)}, p90 ${fmtN(d.installs.p90)}`);
  md(`ratings buckets ${JSON.stringify(d.ratings.buckets)}; score mean ${d.score.mean}, median ${d.score.median}, ratings-weighted ${d.score.ratings_weighted_mean}, ≥4.5: ${d.score.share_4_5_plus}%, <4.0: ${d.score.share_below_4}%; histogram % ${JSON.stringify(d.histogram_share_pct)}`);
  md(`ratings per install: median ${(100 * d.ratings_per_install.median).toFixed(2)}% (p25 ${(100 * d.ratings_per_install.p25).toFixed(2)}%, p75 ${(100 * d.ratings_per_install.p75).toFixed(2)}%), aggregate ${(100 * d.ratings_per_install.aggregate).toFixed(2)}% over ${d.ratings_per_install.apps} apps ≥10k installs`);
  md(`monetisation ${JSON.stringify(d.monetisation)}`);
  md(`IAP (USD listings) ${JSON.stringify(d.iap_usd)}`);
  md(`release years ${JSON.stringify(d.release_years)}`);
  md(`update recency ${JSON.stringify(d.update_recency)}`);
  md();
}
// ratings per install by segment
md('Ratings per install (median, apps ≥10k installs) by segment: ' + UNIVERSE_SEGMENTS.map((s) => `${s} ${(100 * (stats.universe.by_segment[s].ratings_per_install.median || 0)).toFixed(2)}%`).join(', '));
md();

// cohorts: installs by release cohort (core)
const cohort = (a) => { const y = Number((a.released_date || '').slice(0, 4)); return !y ? 'unknown' : y <= 2015 ? '≤2015' : y <= 2018 ? '2016–18' : y <= 2021 ? '2019–21' : y <= 2023 ? '2022–23' : y === 2024 ? '2024' : y === 2025 ? '2025' : '2026'; };
const COH = ['≤2015', '2016–18', '2019–21', '2022–23', '2024', '2025', '2026', 'unknown'];
stats.release_cohorts_core = Object.fromEntries(COH.map((c) => { const r = CORE.filter((a) => cohort(a) === c); return [c, { apps: r.length, sum_max_installs: sum(r.map((a) => num(a.max_installs))), median_installs: median(r.map((a) => num(a.max_installs))), tier1: r.filter((a) => a.tier === 1).length, apps_1m_plus: r.filter((a) => num(a.max_installs) >= 1e6).length }]; }));
md('## Release cohorts (core training segments)');
table(['cohort', 'apps', 'share', 'sum installs', 'median installs', '≥1M installs', 'tier 1'], COH.map((c) => { const d = stats.release_cohorts_core[c]; return [c, d.apps, pct(d.apps, CORE.length), fmtN(d.sum_max_installs), fmtN(d.median_installs), d.apps_1m_plus, d.tier1]; }));

// developer concentration
function devTable(rows, minApps) {
  const by = new Map();
  rows.forEach((a) => { const e = by.get(a.developer) || { developer: a.developer, country: a.developer_country, apps: 0, installs: 0, ratings: 0, segs: {}, titles: [] }; e.apps++; e.installs += num(a.max_installs) || 0; e.ratings += num(a.ratings) || 0; e.segs[a.segment] = (e.segs[a.segment] || 0) + 1; e.titles.push([num(a.max_installs) || 0, a.title]); by.set(a.developer, e); });
  return [...by.values()].filter((e) => e.apps >= minApps).sort((a, b) => b.installs - a.installs);
}
const devCore = devTable(CORE, 1);
const coreInst = sum(CORE.map((a) => num(a.max_installs)));
stats.developer_concentration_core = { developers: devCore.length, single_app_developers: devCore.filter((d) => d.apps === 1).length, with_3_plus_apps: devCore.filter((d) => d.apps >= 3).length, top1_share_of_installs: Math.round((1000 * devCore[0].installs) / coreInst) / 10, top5_share_of_installs: Math.round((1000 * sum(devCore.slice(0, 5).map((d) => d.installs))) / coreInst) / 10, top10_share_of_installs: Math.round((1000 * sum(devCore.slice(0, 10).map((d) => d.installs))) / coreInst) / 10, multi_app_publishers: devCore.filter((d) => d.apps >= 3).map((d) => ({ developer: d.developer, country: d.country, apps: d.apps, sum_max_installs: d.installs, segments: d.segs })) };
md('## Developer concentration (core training segments)');
md(`${devCore.length} developers for ${CORE.length} apps; ${stats.developer_concentration_core.single_app_developers} with one app; ${stats.developer_concentration_core.with_3_plus_apps} with ≥3. Share of summed max installs: top 1 ${stats.developer_concentration_core.top1_share_of_installs}%, top 5 ${stats.developer_concentration_core.top5_share_of_installs}%, top 10 ${stats.developer_concentration_core.top10_share_of_installs}%.`);
table(['publisher', 'country', 'apps', 'sum max installs', 'share', 'segments', 'largest apps'], devCore.filter((d) => d.apps >= 3 || d.installs >= 2e7).slice(0, 25).map((d) => [short(d.developer, 28), d.country, d.apps, fmtN(d.installs), pct(d.installs, coreInst), Object.entries(d.segs).map(([k, v]) => `${k.replace('massmarket_home_workout', 'home').replace('strength_tracker', 'tracker').replace('programs_coaching', 'programs').replace('niche_discipline', 'niche').replace('ai_planner', 'ai')} ${v}`).join(', '), d.titles.sort((a, b) => b[0] - a[0]).slice(0, 2).map((t) => short(t[1], 24)).join('; ')]));
const byCountry = {};
CORE.forEach((a) => { const c = a.developer_country || 'unknown'; const e = (byCountry[c] ||= { apps: 0, installs: 0, t1: 0 }); e.apps++; e.installs += num(a.max_installs) || 0; if (a.tier === 1) e.t1++; });
stats.developer_countries_core = Object.fromEntries(Object.entries(byCountry).sort((a, b) => b[1].installs - a[1].installs));
md('Developer countries (core): ' + Object.entries(byCountry).sort((a, b) => b[1].installs - a[1].installs).slice(0, 16).map(([c, e]) => `${c} ${e.apps} apps / ${fmtN(e.installs)} (${pct(e.installs, coreInst)}) / T1 ${e.t1}`).join('; '));
const byCountryApps = Object.entries(byCountry).sort((a, b) => b[1].apps - a[1].apps).slice(0, 12).map(([c, e]) => `${c} ${e.apps}`);
md('By app count: ' + byCountryApps.join(', '));
const strengthCountry = {};
STRENGTH.forEach((a) => { const c = a.developer_country || 'unknown'; const e = (strengthCountry[c] ||= { apps: 0, installs: 0 }); e.apps++; e.installs += num(a.max_installs) || 0; });
stats.developer_countries_strength_core = Object.fromEntries(Object.entries(strengthCountry).sort((a, b) => b[1].installs - a[1].installs));
md('Developer countries (strength core): ' + Object.entries(strengthCountry).sort((a, b) => b[1].installs - a[1].installs).slice(0, 12).map(([c, e]) => `${c} ${e.apps} apps / ${fmtN(e.installs)}`).join('; '));
md();

// top 40 tables
const segShort = (s) => s.replace('massmarket_home_workout', 'home').replace('strength_tracker', 'tracker').replace('programs_coaching', 'programs').replace('niche_discipline', 'niche').replace('ai_planner', 'ai');
const topRow = (a, i) => [i + 1, short(a.title, 30), `${short(a.developer, 18)} (${a.developer_country_iso2 || '?'})`, segShort(a.segment) + (['gym_variant', 'home_gym_generic'].includes(a.subsegment) ? '*' : ''), fmtN(num(a.max_installs)), fmtN(num(a.ratings)), num(a.score) ? num(a.score).toFixed(2) : '–', (a.released_date || '').slice(0, 4) || '–', a.keywords_top10, a.hf_free_us || '–', a.hf_grossing_us || '–', a.ad_supported ? 'ads' : '', a.iap_range ? `$${a.iap_min}–${a.iap_max}` : (a.free ? 'none' : `paid $${a.price}`)];
const TOP_HEAD = ['#', 'app', 'developer (country)', 'segment', 'max installs', 'ratings', 'score', 'released', 'kw top10', 'US free', 'US gross', 'ads', 'IAP range'];
const byInst = [...CORE].sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0));
const byRat = [...CORE].sort((a, b) => (num(b.ratings) || 0) - (num(a.ratings) || 0));
md('## Top 40 core training apps by installs (store-reported maxInstalls)'); table(TOP_HEAD, byInst.slice(0, 40).map(topRow));
md('## Top 40 core training apps by rating count'); table(TOP_HEAD, byRat.slice(0, 40).map(topRow));
const sByInst = [...STRENGTH].sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0));
const sByRat = [...STRENGTH].sort((a, b) => (num(b.ratings) || 0) - (num(a.ratings) || 0));
md('## Top 40 gym / strength apps (tracker + AI planner + programs + niche) by installs'); table(TOP_HEAD, sByInst.slice(0, 40).map(topRow));
md('## Top 40 gym / strength apps by rating count'); table(TOP_HEAD, sByRat.slice(0, 40).map(topRow));
const GYM = U.filter((a) => ['strength_tracker', 'ai_planner', 'programs_coaching', 'niche_discipline'].includes(a.segment) || (a.segment === 'massmarket_home_workout' && ['gym_variant', 'home_gym_generic'].includes(a.subsegment)));
const gByInst = [...GYM].sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0));
const gByRat = [...GYM].sort((a, b) => (num(b.ratings) || 0) - (num(a.ratings) || 0));
md('## Top 40 gym / strength apps incl. gym variants of mass-market publishers (*), by installs'); table(TOP_HEAD, gByInst.slice(0, 40).map(topRow));
md('Top 40 by rating count (same set): ' + gByRat.slice(0, 40).map((a, i) => `${i + 1} ${short(a.title, 24)} ${fmtN(num(a.ratings))}`).join('; '));
md('Top home-workout apps by installs: ' + U.filter((a) => a.segment === 'massmarket_home_workout' && !['gym_variant', 'home_gym_generic'].includes(a.subsegment)).sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0)).slice(0, 12).map((a) => `${short(a.title, 26)} [${short(a.developer, 14)}] ${fmtN(num(a.max_installs))}`).join('; '));
md();
stats.top40_gym_incl_variants_by_installs = gByInst.slice(0, 40).map((a) => a.app_id);
stats.top40_gym_incl_variants_by_ratings = gByRat.slice(0, 40).map((a) => a.app_id);
stats.gym_incl_variants = describe(GYM);
md('GYM incl. variants: ' + JSON.stringify({ apps: stats.gym_incl_variants.apps, installs: stats.gym_incl_variants.installs, ratings: stats.gym_incl_variants.ratings.buckets, score: stats.gym_incl_variants.score, hist: stats.gym_incl_variants.histogram_share_pct, monet: stats.gym_incl_variants.monetisation, iap: stats.gym_incl_variants.iap_usd, upd: stats.gym_incl_variants.update_recency }));
md();
md('Adjacent leaders by installs: ' + ['gym_chain_member', 'wearable_platform_equipment', 'coaching_platform_b2b', 'nutrition_adjacent', 'other_fitness'].map((s) => `${s}: ` + U.filter((a) => a.segment === s).sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0)).slice(0, 6).map((a) => `${short(a.title, 22)} ${fmtN(num(a.max_installs))}`).join(', ')).join(' || '));
md();
stats.top40_core_by_installs = byInst.slice(0, 40).map((a) => a.app_id);
stats.top40_core_by_ratings = byRat.slice(0, 40).map((a) => a.app_id);
stats.top40_strength_by_installs = sByInst.slice(0, 40).map((a) => a.app_id);
stats.top40_strength_by_ratings = sByRat.slice(0, 40).map((a) => a.app_id);
// ratings-per-install extremes among larger strength apps
const rpiRows = STRENGTH.filter((a) => num(a.max_installs) >= 1e6 && num(a.ratings) > 0).map((a) => ({ a, r: num(a.ratings) / num(a.max_installs) })).sort((x, y) => y.r - x.r);
md('Ratings per install among gym/strength apps ≥1M installs — highest: ' + rpiRows.slice(0, 8).map((x) => `${short(x.a.title, 24)} ${(100 * x.r).toFixed(1)}%`).join(', ') + ' — lowest: ' + rpiRows.slice(-8).map((x) => `${short(x.a.title, 24)} ${(100 * x.r).toFixed(1)}%`).join(', '));
md();

// ---- 5. newcomers ----------------------------------------------------------------------------------------
const CORE_KW = new Set(KEYWORDS.filter((k) => k.core).map((k) => k.keyword));
const GENERIC_KW = new Set(KEYWORDS.filter((k) => !k.brand).map((k) => k.keyword));
const newcomers = U.filter((a) => a.released_date >= '2025-01-01').map((a) => {
  const ranks = (set, pred) => { const o = []; for (const c of SEARCH_COUNTRIES) for (const [k, r] of Object.entries(a.keyword_ranks[c] || {})) if (set.has(k) && pred(r)) o.push({ c, k, r }); return o; };
  const coreTop30 = ranks(CORE_KW, (r) => r <= 30);
  const coreTop10 = ranks(CORE_KW, (r) => r <= 10);
  const genTop30 = ranks(GENERIC_KW, (r) => r <= 30);
  const bestCoreUs = coreTop30.filter((x) => x.c === 'us').sort((x, y) => x.r - y.r)[0];
  return { a, coreTop30, coreTop10, genTop30, bestCoreUs, onChart: a.hf_chart_lists > 0 };
}).filter((x) => x.onChart || x.coreTop30.length > 0);
const newRows = newcomers.sort((x, y) => (num(y.a.max_installs) || 0) - (num(x.a.max_installs) || 0)).map((x) => ({
  app_id: x.a.app_id, title: x.a.title, developer: x.a.developer, developer_country: x.a.developer_country, segment: x.a.segment, tier: x.a.tier, released_date: x.a.released_date,
  installs_bucket: x.a.installs_bucket, max_installs: x.a.max_installs, ratings: x.a.ratings, score: x.a.score, ad_supported: x.a.ad_supported, iap_range: x.a.iap_range,
  hf_chart_lists: x.a.hf_chart_lists, best_hf_free_rank: x.a.best_hf_free_rank, best_hf_free_country: x.a.best_hf_free_country, best_hf_grossing_rank: x.a.best_hf_grossing_rank, best_hf_grossing_country: x.a.best_hf_grossing_country, hf_free_us: x.a.hf_free_us, hf_grossing_us: x.a.hf_grossing_us,
  core_keywords_top30_any_storefront: new Set(x.coreTop30.map((r) => r.k)).size, core_keywords_top10_us: x.coreTop10.filter((r) => r.c === 'us').length, core_keywords_top30_us: x.coreTop30.filter((r) => r.c === 'us').length,
  best_core_keyword_us: x.bestCoreUs ? `${x.bestCoreUs.k} #${x.bestCoreUs.r}` : '', generic_keywords_top30_any_storefront: new Set(x.genTop30.map((r) => r.k)).size
}));
writeCsv(path.join(OUT_DIR, 'gp_newcomers.csv'), Object.keys(newRows[0]), newRows);
stats.newcomers = { definition: 'universe apps with store release date >= 2025-01-01 that are on any H&F chart (7 storefronts) or in the top 30 for any core keyword (5 storefronts)', count: newRows.length, by_segment: newRows.reduce((o, r) => { o[r.segment] = (o[r.segment] || 0) + 1; return o; }, {}), released_2026: newRows.filter((r) => r.released_date >= '2026-01-01').length, with_1m_plus_installs: newRows.filter((r) => num(r.max_installs) >= 1e6).length, universe_released_2025_plus: U.filter((a) => a.released_date >= '2025-01-01').length };
md('## Newcomers (released ≥ 2025-01-01; on an H&F chart or top 30 for a core keyword)');
md(JSON.stringify(stats.newcomers));
table(['app', 'developer (country)', 'segment', 'released', 'max installs', 'ratings', 'score', 'best free rank', 'best gross rank', 'core kw top30 (US / any storefront)', 'best core kw (US)', 'ads'], newRows.filter((r) => CORE_SEGMENTS.includes(r.segment)).slice(0, 45).map((r) => [short(r.title, 30), `${short(r.developer, 18)} (${byId.get(r.app_id).developer_country_iso2})`, segShort(r.segment), r.released_date, fmtN(num(r.max_installs)), fmtN(num(r.ratings)), r.score || '–', r.best_hf_free_rank ? `${r.best_hf_free_rank} ${r.best_hf_free_country}` : '–', r.best_hf_grossing_rank ? `${r.best_hf_grossing_rank} ${r.best_hf_grossing_country}` : '–', `${r.core_keywords_top30_us} / ${r.core_keywords_top30_any_storefront}`, r.best_core_keyword_us || '–', r.ad_supported ? 'ads' : '']));

// share of each generic keyword's US results taken by apps released since 2025
stats.newcomer_presence_by_keyword_us = KEYWORDS.filter((k) => !k.brand).map((k) => {
  const l = kwRows.filter((r) => r.country === 'us' && r.keyword === k.keyword);
  const isNew = (r) => (byId.get(r.app_id)?.released_date || '') >= '2025-01-01';
  return { keyword: k.keyword, core: k.core, returned: l.length, released_2025_plus: l.filter(isNew).length, released_2025_plus_in_top10: l.filter((r) => r.rank <= 10 && isNew(r)).length };
}).sort((a, b) => b.released_2025_plus - a.released_2025_plus);
md('Apps released 2025+ in US results per generic keyword: ' + stats.newcomer_presence_by_keyword_us.filter((x) => x.released_2025_plus > 0).map((x) => `${x.keyword} ${x.released_2025_plus}/${x.returned} (top10 ${x.released_2025_plus_in_top10})`).join('; '));
md('Keywords with none: ' + stats.newcomer_presence_by_keyword_us.filter((x) => x.released_2025_plus === 0).map((x) => x.keyword).join(', '));
md();

// ---- 6. country differences ------------------------------------------------------------------------------
md('## Country differences');
const setOf = (cc, coll, n) => new Set(hfCharts.filter((r) => r.country === cc && r.collection === coll && r.rank <= n).map((r) => r.app_id));
stats.country = { overlap_top100_free_with_us: {}, overlap_top50_grossing_with_us: {}, local_only_training_apps: {} };
for (const cc of CHART_COUNTRIES) {
  const usF = setOf('us', 'top_free', 100); const f = setOf(cc, 'top_free', 100);
  const usG = setOf('us', 'top_grossing', 50); const g = setOf(cc, 'top_grossing', 50);
  stats.country.overlap_top100_free_with_us[cc] = [...f].filter((x) => usF.has(x)).length;
  stats.country.overlap_top50_grossing_with_us[cc] = `${[...g].filter((x) => usG.has(x)).length}/${g.size}`;
  const usAll = new Set(hfCharts.filter((r) => r.country === 'us').map((r) => r.app_id));
  const local = hfCharts.filter((r) => r.country === cc && r.rank <= 100 && !usAll.has(r.app_id)).map((r) => byId.get(r.app_id)).filter((a) => a && ['gym_strength', 'home_workout', 'gym_chain_club'].includes(chartClass(a)));
  stats.country.local_only_training_apps[cc] = [...new Set(local.map((a) => `${a.title} [${a.segment}; ${a.developer_country}]`))];
  // developer country mix of top-100 free
  const devC = {}; [...f].forEach((id) => { const c = byId.get(id)?.developer_country || '?'; devC[c] = (devC[c] || 0) + 1; });
  md(`- **${cc}**: top-100 free shared with US top-100 free: ${stats.country.overlap_top100_free_with_us[cc]}; top-50 grossing shared with US top-50 grossing: ${stats.country.overlap_top50_grossing_with_us[cc]}; developer countries of top-100 free: ${Object.entries(devC).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  md(`  local (not on any US H&F chart) gym/home/chain apps in top 100 of ${cc} charts: ${stats.country.local_only_training_apps[cc].slice(0, 14).map((s) => short(s, 60)).join('; ') || 'none'}`);
}
md();
// keyword overlap between storefronts
stats.keyword_storefront_overlap = {};
for (const cc of SEARCH_COUNTRIES.filter((c) => c !== 'us')) {
  let same1 = 0; let n = 0; let ov = 0; let tot = 0;
  for (const k of KEYWORDS) {
    const us = kwRows.filter((r) => r.country === 'us' && r.keyword === k.keyword).sort((a, b) => a.rank - b.rank);
    const o = kwRows.filter((r) => r.country === cc && r.keyword === k.keyword).sort((a, b) => a.rank - b.rank);
    if (!us.length || !o.length) continue;
    n++; if (us[0].app_id === o[0].app_id) same1++;
    const a = us.slice(0, 10).map((r) => r.app_id); const b = new Set(o.slice(0, 10).map((r) => r.app_id));
    ov += a.filter((x) => b.has(x)).length; tot += Math.min(a.length, b.size);
  }
  stats.keyword_storefront_overlap[cc] = { keywords: n, same_rank1_as_us: same1, avg_top10_overlap_pct: Math.round((1000 * ov) / tot) / 10 };
}
md('Keyword overlap vs US: ' + JSON.stringify(stats.keyword_storefront_overlap));
for (const cc of ['gb', 'au', 'ca', 'de']) {
  const visC = M.filter((a) => (a[`keywords_top10_${cc}`] || 0) > 0).sort((a, b) => b[`keywords_top10_${cc}`] - a[`keywords_top10_${cc}`]).slice(0, 10);
  md(`- ${cc} top keyword visibility: ` + visC.map((a) => `${short(a.title, 22)} ${a[`keywords_top10_${cc}`]} (US ${a.keywords_top10})`).join('; '));
}
md();

// ---- 7. cross-platform check against the project's iOS dataset (if present) -------------------------------
const iosFile = path.resolve(OUT_DIR, '..', 'ios', 'ios_apps_master.csv');
if (fs.existsSync(iosFile)) {
  const ios = readCsv(iosFile);
  const iosStat = fs.statSync(iosFile);
  const normDev = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\b(inc|llc|ltd|limited|gmbh|s\.?l\.?|pte|co|corp|corporation|company|ab|as|oy|bv|b\.v\.|srl|s\.r\.o\.|pty|apps?|studios?|labs?|technologies|technology|software|group|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const brand = (t) => String(t || '').split(/[:\-–|・]/)[0].toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(app|workout|workouts|fitness|gym|tracker|planner|log|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const iosByBundle = new Map(ios.map((r) => [r.bundle_id.toLowerCase(), r]));
  const iosByDev = new Map();
  ios.forEach((r) => { for (const d of new Set([normDev(r.developer), normDev(r.seller)])) if (d) { if (!iosByDev.has(d)) iosByDev.set(d, []); iosByDev.get(d).push(r); } });
  // Known cross-store publisher names (same publisher, different legal name on the App Store).
  const DEV_ALIAS = { 'leap fitness': ['abishkking'], 'simple design': ['abishkking', 'simple design'], 'hevy gym workout tracker': ['hevy'], 'lyfta gym workout tracker': ['lyfta'] };
  const STOP = new Set(['app', 'the', 'and', 'for', 'at', 'in', 'of', 'to', 'by', 'with', 'your', 'my', 'a']);
  const toks = (t) => new Set(String(t || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)));
  const iosToks = ios.map((r) => ({ r, t: toks(r.name) }));
  const jac = (x, y) => { let c = 0; for (const w of x) if (y.has(w)) c++; return { c, j: c / (x.size + y.size - c || 1) }; };
  const cand = CORE.filter((a) => a.tier <= 2 || num(a.max_installs) >= 1e6 || a.keywords_top10 >= 3).sort((a, b) => (num(b.max_installs) || 0) - (num(a.max_installs) || 0));
  const rows = cand.map((a) => {
    let m = iosByBundle.get(a.app_id.toLowerCase()); let how = m ? 'bundle_id' : '';
    const b = brand(a.title);
    const ta = toks(a.title);
    if (!m) {
      const nd = normDev(a.developer);
      let devApps = iosByDev.get(nd) || [];
      for (const [k, list] of Object.entries(DEV_ALIAS)) if (nd.includes(k)) for (const al of list) for (const [d, apps] of iosByDev) if (d.includes(al)) devApps = devApps.concat(apps);
      if (devApps.length) {
        const scored = devApps.map((r) => { const ib = brand(r.name); const { c, j } = jac(ta, toks(r.name)); return { r, s: (ib && b && (ib === b || ib.startsWith(b) || b.startsWith(ib)) ? 1 : 0) + j, c }; }).sort((x, y) => y.s - x.s);
        if (scored[0].s >= 0.5) { m = scored[0].r; how = 'developer+title'; } else { how = `developer_on_ios_other_titles(${devApps.length})`; }
      }
    }
    if (!m && b && b.length >= 4) {
      const hits = ios.filter((r) => brand(r.name) === b);
      if (hits.length === 1) { m = hits[0]; how = 'brand_name'; }
    }
    if (!m) {
      // whole-title similarity across the iOS dataset (needs >= 3 shared words and Jaccard >= 0.6)
      let best = null;
      for (const it of iosToks) { const { c, j } = jac(ta, it.t); if (c >= 3 && j >= 0.6 && (!best || j > best.j)) best = { r: it.r, j }; }
      if (best) { m = best.r; how = `title_similarity(${best.j.toFixed(2)})`; }
    }
    // confidence that the iOS row is the SAME publisher's app (title-only matches are usually look-alikes)
    const devTok = (x) => new Set(normDev(x).split(' ').filter((w) => w.length > 3));
    const sharedDev = m ? [...devTok(a.developer)].some((w) => devTok(`${m.developer} ${m.seller}`).has(w)) : false;
    const conf = !m ? 'none' : (how === 'bundle_id' || how === 'developer+title') ? 'same_publisher' : sharedDev ? 'same_publisher' : how === 'brand_name' ? 'same_brand_name_other_legal_entity' : 'lookalike_title_other_publisher';
    return { app_id: a.app_id, title: a.title, developer: a.developer, developer_country: a.developer_country, segment: a.segment, subsegment: a.subsegment, tier: a.tier, max_installs: a.max_installs, ratings: a.ratings, play_keywords_top10_us: a.keywords_top10, play_keywords_ranked_us: a.keywords_top50, play_best_hf_free_rank: a.best_hf_free_rank, play_best_hf_grossing_rank: a.best_hf_grossing_rank, ios_match: conf, match_basis: how, ios_app_id: m?.app_id ?? '', ios_name: m?.name ?? '', ios_developer: m?.developer ?? '', ios_kw_top10_us: m?.kw_top10_us ?? '', ios_kw_ranked_us: m?.kw_ranked_us ?? '', ios_best_hf_free_rank: m?.best_hf_free_rank ?? '', ios_best_hf_grossing_rank: m?.best_hf_grossing_rank ?? '', ios_segment: m?.segment ?? '',
      // Play shows one worldwide rating count; the iOS dataset holds the US storefront count only.
      ios_rating_count_us: m?.rating_count_us ?? '', ios_avg_rating_us: m?.avg_rating_us ?? '',
      play_ratings_per_ios_us_rating: m && Number(m.rating_count_us) > 0 && num(a.ratings) > 0 ? Math.round((100 * num(a.ratings)) / Number(m.rating_count_us)) / 100 : '' };
  });
  writeCsv(path.join(OUT_DIR, 'gp_android_vs_ios_match.csv'), Object.keys(rows[0]), rows);
  const iosKwFile = path.resolve(OUT_DIR, '..', 'ios', 'ios_keyword_rankings.csv');
  if (fs.existsSync(iosKwFile)) {
    const generic = new Set(KEYWORDS.filter((k) => !k.brand).map((k) => k.keyword));
    const iosDev = new Map(ios.map((r) => [r.app_id, r.developer]));
    const slots = {}; let total = 0; const kwSeen = new Set();
    for (const r of readCsv(iosKwFile)) { if (r.country !== 'us' || !generic.has(r.keyword) || Number(r.rank) > 10) continue; total++; kwSeen.add(r.keyword); const d = iosDev.get(r.app_id) || r.developer; slots[d] = (slots[d] || 0) + 1; }
    stats.ios_us_generic_top10_slots = { source: 'ios/ios_keyword_rankings.csv (sibling dataset)', keywords: kwSeen.size, total, by_developer_top25: Object.entries(slots).sort((a, b) => b[1] - a[1]).slice(0, 25) };
    md('iOS (sibling dataset) US top-10 slots on the same generic keywords: ' + total + ' over ' + kwSeen.size + ' keywords — ' + stats.ios_us_generic_top10_slots.by_developer_top25.map(([k, v]) => `${k} ${v}`).join(', '));
  }
  const cnt = (v) => rows.filter((r) => r.ios_match === v).length;
  stats.android_vs_ios = { ios_dataset: 'ios/ios_apps_master.csv', ios_dataset_modified_utc: iosStat.mtime.toISOString(), ios_apps: ios.length, android_candidates: rows.length, same_publisher: cnt('same_publisher'), same_brand_name_other_legal_entity: cnt('same_brand_name_other_legal_entity'), lookalike_title_other_publisher: cnt('lookalike_title_other_publisher'), none: cnt('none'), note: 'automatic name / developer / bundle-id matching against the project iOS dataset; "none" and "lookalike" mean no same-publisher iOS app was found in that dataset, not proof of absence from the App Store' };
  md('## Android vs iOS presence (project iOS dataset)');
  md(JSON.stringify(stats.android_vs_ios));
  const gymish = (r) => ['strength_tracker', 'ai_planner', 'programs_coaching', 'niche_discipline'].includes(r.segment) || ['gym_variant', 'home_gym_generic'].includes(r.subsegment);
  md('Gym / strength apps (incl. gym variants) — review table:');
  table(['app', 'developer (cc)', 'seg', 'installs', 'Play kw10/ranked', 'iOS status', 'iOS name', 'iOS developer', 'iOS kw10/ranked', 'iOS best free/gross'], rows.filter(gymish).slice(0, 110).map((r) => [short(r.title, 28), `${short(r.developer, 16)} (${byId.get(r.app_id).developer_country_iso2})`, segShort(r.segment), fmtN(num(r.max_installs)), `${r.play_keywords_top10_us}/${r.play_keywords_ranked_us}`, r.ios_match.replace('same_brand_name_other_legal_entity', 'brand≈').replace('lookalike_title_other_publisher', 'lookalike').replace('same_publisher', 'same'), short(r.ios_name, 26), short(r.ios_developer, 18), r.ios_match === 'none' ? '' : `${r.ios_kw_top10_us}/${r.ios_kw_ranked_us}`, r.ios_match === 'none' ? '' : `${r.ios_best_hf_free_rank || '–'}/${r.ios_best_hf_grossing_rank || '–'}`]));
  const ratioRows = rows.filter((r) => ['same_publisher', 'same_brand_name_other_legal_entity'].includes(r.ios_match) && gymish(r) && r.play_ratings_per_ios_us_rating !== '' && (num(r.ratings) >= 10000 || Number(r.ios_rating_count_us) >= 10000)).sort((x, y) => y.play_ratings_per_ios_us_rating - x.play_ratings_per_ios_us_rating);
  stats.android_vs_ios.ratings_ratio_note = 'Play rating count (worldwide) divided by iOS US rating count, same-publisher gym / strength apps with 10k+ ratings on either store';
  stats.android_vs_ios.ratings_ratio = ratioRows.map((r) => ({ app_id: r.app_id, title: r.title, play_ratings: num(r.ratings), ios_us_ratings: Number(r.ios_rating_count_us), ratio: r.play_ratings_per_ios_us_rating }));
  md('Play ratings (worldwide) per iOS US rating, same-publisher gym apps with 10k+ ratings on either store (' + ratioRows.length + '): ' + ratioRows.map((r) => `${short(r.title, 22)} ${fmtN(num(r.ratings))} / ${fmtN(Number(r.ios_rating_count_us))} = ${r.play_ratings_per_ios_us_rating}`).join('; '));
  md();
  md('Home-workout apps without a same-publisher iOS match: ' + rows.filter((r) => !gymish(r) && !['same_publisher', 'same_brand_name_other_legal_entity'].includes(r.ios_match)).slice(0, 40).map((r) => `${short(r.title, 24)} [${short(r.developer, 14)}] ${fmtN(num(r.max_installs))}`).join('; '));
  md();
}

writeJsonAtomic(path.join(OUT_DIR, 'gp_universe_stats.json'), stats, true);
const text = out.join('\n');
if (typeof args.md === 'string') fs.writeFileSync(args.md, text); else console.log(text);
console.error(`analysis written: ${fs.readdirSync(OUT_DIR).join(', ')}`);
