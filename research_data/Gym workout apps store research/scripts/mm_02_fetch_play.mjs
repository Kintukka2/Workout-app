// mm_02_fetch_play.mjs — Google Play developer portfolios for the mass-market publisher profiles.
//
//   1. gplay.developer({ devId, num: 200, country: 'us', lang: 'en' }) for every Play developer account
//      listed in DEVS (US storefront developer page).
//   2. gplay.app() for every portfolio app that is not already in the main harvest cache
//      (raw/android/apps/<appId>.json, written by gp_03_fetch_details.mjs) — those are reused as-is.
//   3. gplay.app() for a few explicit app ids (EXTRA_APPS) that are not on a listed developer page.
//   4. gplay.datasafety() for the flagship apps (FLAGSHIPS).
//
// Raw responses are cached outside the repo (MM_RAW_DIR/gp_dev, gp_apps, gp_datasafety); contact fields are
// replaced by the developer country before anything is written (minimiseContact). Throttle: one request
// start per GP_MIN_GAP_MS (run with GP_MIN_GAP_MS=1000 because other jobs share the host).
//
// Usage: GP_MIN_GAP_MS=1000 node mm_02_fetch_play.mjs
// Output (derived, via mm_05): none here; this script only fills the raw cache and prints a summary.

import fs from 'node:fs';
import path from 'node:path';
import {
  loadGplay, requestOptions, withRetry, writeJsonAtomic, readJson, appFile, log, nowIso, httpStats, slug
} from './gp_common.mjs';
import { minimiseContact } from './gp_country.mjs';

const MM_RAW = process.env.MM_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/massmarket';
const DEV_DIR = path.join(MM_RAW, 'gp_dev');
const APP_DIR = path.join(MM_RAW, 'gp_apps');
const DS_DIR = path.join(MM_RAW, 'gp_datasafety');
for (const d of [DEV_DIR, APP_DIR, DS_DIR]) fs.mkdirSync(d, { recursive: true });

// Play developer accounts: [publisher key, developer name as shown, devId for the developer page]
export const DEVS = [
  ['leap', 'Leap Fitness Group', 'Leap Fitness Group'],
  ['simpledesign', 'Simple Design Ltd.', 'Simple Design Ltd.'],
  ['ezhealth', 'EZ Health', 'EZ Health'],
  ['welltech', 'WELLTECH APPS LIMITED', '5137904782958257230'],
  ['betterme', 'BetterMe Limited', 'BetterMe Limited'],
  ['amo', 'AMO Apps', 'AMO Apps'],
  ['enerjoy', 'ENERJOY PTE. LTD.', '5785833978814606982'],
  ['fitness22', 'Fitness22', '6419234961105920523'],
  ['nextvision', 'Next Vision Limited', 'Next Vision Limited'],
  ['fastbuilder', '7M Limited', '8481011861054061168'],
  ['perigee', 'Perigee AB', '6605177127598613526'],
  ['fitify', 'Fitify Workouts s.r.o.', '8442910174173427613'],
  ['fitify', 'Fitify Apps', '8217276847831656300'],
  ['vgfit', 'VGFIT LLC', '7036987662108625953'],
  ['simple', 'AM APPS LTD', 'AM APPS LTD'],
  ['sworkit', 'Nexercise Inc', '6051577810176631435'],
  ['downdog', 'Yoga Buddhi Co.', 'Yoga Buddhi Co.'],
  ['bodbot', 'BodBot', '8404024925803725317'],
  ['musclemonster', 'TechPionners Team', '8429985153700026319'],
  ['fitcraft', 'FitCraft Technologies', '8662370508378165173'],
  ['extramile', 'Extramile Limited', 'Extramile Limited'],
  ['simple', 'Simple.Life Apps Inc', 'Simple.Life Apps Inc'],
  ['verv', 'Verv Inc', 'Verv Inc'],
  ['organic', 'Organic Apps Inc', 'Organic Apps Inc'],
  ['dailyworkouts', 'Daily Workout Apps, LLC', 'Daily Workout Apps, LLC'],
  ['luvu', 'Luvu, Inc.', 'Luvu, Inc.'],
  ['other_tier1', 'Easy Fitness App', 'Easy Fitness App'],
  ['other_tier1', 'Sharpster', 'Sharpster'],
  ['other_tier1', 'TarrySoft', '5205203510005477343'],
  ['other_tier1', 'Cards', '6469737508386097450'],
  ['other_tier1', 'BLUEBASE', 'BLUEBASE'],
  ['other_tier1', 'HIIT Workout Soft', 'HIIT Workout Soft'],
  ['other_tier1', 'Nexoft - Fitness Apps', '8399952291441459619'],
  ['other_tier1', 'AxiomRun', 'AxiomRun']
];

// Explicit listings to resolve (not reachable through the developer pages above)
const EXTRA_APPS = (process.env.MM_EXTRA_APPS || 'com.bendingspoons.thirtydayfitness,com.tinymission.dailyworkoutsfree')
  .split(',').map((x) => x.trim()).filter(Boolean);

// Store searches used only to locate the Play listing of brands whose package id is not in the datasets
// (top 8 results kept: appId, title, developer).
const SEARCH_TERMS = ['simple weight loss coach', 'verv fitness', 'organic fit workout for women', 'luvu home workouts',
  'getfit home fitness workout', '30 day fitness bending spoons', 'unimeal', 'harna fitness', 'shapy vgfit', 'profit workout planner vgfit'];

const FLAGSHIPS = [
  'homeworkout.homeworkouts.noequipment', 'gymworkout.gym.gymlog.gymtrainer', 'sixpack.sixpackabs.absworkout',
  'musclebooster.workout.home.gym.abs.loseweight', 'net.workout.lose.weight.fitness.fit.coach',
  'com.gen.workoutme', 'com.amomedia.madmuscles', 'fitness.home.workout.weight.loss', 'com.fitness22.workout',
  'com.mejordailytracker.app', 'net.workoutinc.seven_7minutesfitness_forwomen', 'se.perigee.android.seven',
  'com.fitifyworkouts.bodyweight.workoutapp', 'softin.my.fast.fitness', 'loseweight.weightloss.workout.fitness'
];

const gplay = await loadGplay();
const devFile = (name) => path.join(DEV_DIR, `${slug(name)}.json`);
const mmAppFile = (appId) => path.join(APP_DIR, `${appId}.json`);

async function fetchApp(appId) {
  const main = readJson(appFile(appId));
  if (main && main.status === 'ok') return { source: 'main_cache', rec: main };
  const prev = readJson(mmAppFile(appId));
  if (prev && (prev.status === 'ok' || prev.status === 'not_found')) return { source: 'mm_cache', rec: prev };
  try {
    const data = await withRetry(`app ${appId}`, () => gplay.app({ appId, country: 'us', lang: 'en', requestOptions: requestOptions() }), { retries: 3 });
    const rec = { appId, status: 'ok', detail_country: 'us', lang: 'en', fetched_at: nowIso(), data: minimiseContact(data) };
    writeJsonAtomic(mmAppFile(appId), rec);
    return { source: 'fetched', rec };
  } catch (e) {
    if (e && e.status === 404) {
      const rec = { appId, status: 'not_found', detail_country: null, lang: 'en', fetched_at: nowIso(), data: null };
      writeJsonAtomic(mmAppFile(appId), rec);
      return { source: 'fetched', rec };
    }
    log(`app ${appId}: ERROR ${String(e.message).slice(0, 200)}`);
    return { source: 'error', rec: null };
  }
}

const summary = [];
for (const [key, name, devId] of DEVS) {
  const file = devFile(name);
  let rec = readJson(file);
  if (!rec || rec.status !== 'ok') {
    try {
      const list = await withRetry(`developer ${name}`, () => gplay.developer({ devId, num: 200, country: 'us', lang: 'en', fullDetail: false, requestOptions: requestOptions() }), { retries: 3 });
      rec = { key, developer: name, devId, status: 'ok', country: 'us', fetched_at: nowIso(), results: list.map((a) => ({ appId: a.appId, title: a.title, score: a.score, free: a.free })) };
    } catch (e) {
      rec = { key, developer: name, devId, status: e && e.status === 404 ? 'not_found' : 'error', error: String(e.message).slice(0, 200), fetched_at: nowIso(), results: [] };
      log(`developer ${name}: ${rec.status} ${rec.error}`);
    }
    writeJsonAtomic(file, rec);
  }
  let fetched = 0; let reused = 0; let failed = 0;
  for (const a of rec.results) {
    const r = await fetchApp(a.appId);
    if (r.source === 'fetched') fetched++; else if (r.source === 'error') failed++; else reused++;
  }
  summary.push({ key, name, apps: rec.results.length, fetched, reused, failed, status: rec.status });
  log(`developer ${name}: ${rec.results.length} apps (fetched ${fetched}, reused ${reused}, failed ${failed}); http ${httpStats.requests}`);
}
for (const appId of EXTRA_APPS) {
  const r = await fetchApp(appId);
  log(`extra ${appId}: ${r.rec ? r.rec.status : 'error'} ${r.rec && r.rec.data ? `${r.rec.data.title} | ${r.rec.data.developer} | ${r.rec.data.maxInstalls}` : ''}`);
}
const SEARCH_DIR = path.join(MM_RAW, 'gp_search');
fs.mkdirSync(SEARCH_DIR, { recursive: true });
for (const term of SEARCH_TERMS) {
  const file = path.join(SEARCH_DIR, `${slug(term)}.json`);
  let rec = readJson(file);
  if (!rec) {
    try {
      const res = await withRetry(`search ${term}`, () => gplay.search({ term, num: 8, country: 'us', lang: 'en', fullDetail: false, requestOptions: requestOptions() }), { retries: 2 });
      rec = { term, status: 'ok', fetched_at: nowIso(), results: res.slice(0, 8).map((a) => ({ appId: a.appId, title: a.title, developer: a.developer })) };
    } catch (e) {
      rec = { term, status: 'error', error: String(e.message).slice(0, 200), fetched_at: nowIso(), results: [] };
    }
    writeJsonAtomic(file, rec);
  }
  log(`search "${term}": ${rec.results.slice(0, 5).map((r) => `${r.title} [${r.developer}] ${r.appId}`).join(' ; ')}`);
}
for (const appId of FLAGSHIPS) {
  const file = path.join(DS_DIR, `${appId}.json`);
  if (fs.existsSync(file)) continue;
  try {
    const ds = await withRetry(`datasafety ${appId}`, () => gplay.datasafety({ appId, lang: 'en', requestOptions: requestOptions() }), { retries: 2 });
    writeJsonAtomic(file, { appId, status: 'ok', fetched_at: nowIso(), data: ds });
  } catch (e) {
    writeJsonAtomic(file, { appId, status: 'error', error: String(e.message).slice(0, 200), fetched_at: nowIso() });
    log(`datasafety ${appId}: ERROR ${String(e.message).slice(0, 160)}`);
  }
}
log(`done; http requests ${httpStats.requests}`);
console.log(JSON.stringify(summary));
