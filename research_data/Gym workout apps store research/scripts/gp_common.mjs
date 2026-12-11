// gp_common.mjs — shared helpers for the Google Play harvest (gym / strength workout app research).
//
// All gp_*.mjs scripts import this file. Nothing here writes into the repo except through OUT_DIR
// (derived CSV/JSON). Raw store responses are cached OUTSIDE the repo in RAW_DIR.
//
// Environment overrides:
//   GP_SCRAPER_DIR  folder that contains node_modules/google-play-scraper (ESM, v10.x). Never inside the repo.
//   GP_RAW_DIR      raw response cache (default: session scratchpad .../raw/android)
//   GP_OUT_DIR      derived datasets (default: ../android next to this scripts folder)
//   GP_MIN_GAP_MS   minimum gap between HTTP requests in ms (default 400 => 2.5 requests/second, hard cap 3/s)
//
// Network etiquette: every HTTP request the scraper makes (including its internal pagination calls) passes
// through one global gate (min gap between request starts), retries use exponential backoff, TLS verification
// is never touched, and every successful response is cached so a rerun never refetches.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const SCRAPER_DIR = process.env.GP_SCRAPER_DIR || '/tmp/claude-0/s/464126820108/scratchpad/gp-test';
export const RAW_DIR = process.env.GP_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/android';
export const OUT_DIR = process.env.GP_OUT_DIR || path.resolve(here, '..', 'android');
export const MIN_GAP_MS = Math.max(334, Number(process.env.GP_MIN_GAP_MS || 400)); // never faster than 3 req/s

// ---------------------------------------------------------------------------------------------------------
// Study design constants
// ---------------------------------------------------------------------------------------------------------

export const CHART_COUNTRIES = ['us', 'gb', 'au', 'ca', 'de', 'in', 'br'];
export const SEARCH_COUNTRIES = ['us', 'gb', 'au', 'ca', 'de'];
export const COLLECTIONS = ['TOP_FREE', 'TOP_PAID', 'GROSSING'];
export const COLLECTION_LABEL = { TOP_FREE: 'top_free', TOP_PAID: 'top_paid', GROSSING: 'top_grossing' };
export const CHART_NUM = 200;
export const SEARCH_NUM = 50;

// Keyword list in the order given in the research brief. `group` is an analyst label; `core` marks the
// head terms that describe a gym / strength workout app (used for "core keyword" analyses); `brand` marks
// competitor brand terms.
const KW = (keyword, group, core = false) => ({ keyword, group, core, brand: group === 'brand' });
export const KEYWORDS = [
  KW('gym workout', 'head', true), KW('gym', 'head', true), KW('workout', 'head', true), KW('fitness', 'head', false),
  KW('workout tracker', 'tracker', true), KW('gym tracker', 'tracker', true), KW('gym log', 'tracker', true),
  KW('workout log', 'tracker', true), KW('lift log', 'tracker', false), KW('training log', 'tracker', false),
  KW('gym diary', 'tracker', false), KW('workout journal', 'tracker', false),
  KW('weight lifting', 'strength', true), KW('weightlifting tracker', 'tracker', true), KW('weight training', 'strength', true),
  KW('strength training', 'strength', true), KW('resistance training', 'strength', false),
  KW('workout planner', 'planner', true), KW('gym workout planner', 'planner', true), KW('gym planner', 'planner', true),
  KW('workout plan', 'planner', true), KW('workout routine', 'planner', true), KW('gym routine', 'planner', true),
  KW('workout app', 'head', true), KW('gym app', 'head', true), KW('lifting app', 'strength', true),
  KW('exercise tracker', 'tracker', false), KW('exercise library', 'tools', false),
  KW('bodybuilding', 'strength', true), KW('powerlifting', 'discipline', false), KW('muscle building', 'strength', true),
  KW('hypertrophy', 'strength', false), KW('progressive overload', 'strength', false), KW('push pull legs', 'strength', false),
  KW('5x5', 'discipline', false), KW('rep counter', 'tools', false), KW('rest timer', 'tools', false),
  KW('1rm calculator', 'tools', false), KW('plate calculator', 'tools', false), KW('barbell', 'strength', false),
  KW('dumbbell workout', 'modality', false), KW('kettlebell workout', 'modality', false), KW('calisthenics', 'discipline', false),
  KW('crossfit', 'discipline', false), KW('hiit workout', 'modality', false), KW('abs workout', 'modality', false),
  KW('home workout', 'modality', false), KW('workout for women', 'audience', false), KW('workout for men', 'audience', false),
  KW('strength training for women', 'audience', false), KW('gym for beginners', 'audience', false),
  KW('personal trainer', 'coaching', true), KW('online personal trainer', 'coaching', false), KW('fitness coach', 'coaching', false),
  KW('ai workout', 'ai', true), KW('ai personal trainer', 'ai', true), KW('ai fitness coach', 'ai', false),
  KW('workout generator', 'ai', false), KW('fitness tracker', 'head', false),
  KW('strong', 'brand'), KW('hevy', 'brand'), KW('fitbod', 'brand'), KW('jefit', 'brand'),
  KW('stronglifts', 'brand'), KW('boostcamp', 'brand'), KW('caliber', 'brand'), KW('ladder', 'brand')
].map((k, i) => ({ order: i + 1, ...k }));

// ---------------------------------------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------------------------------------

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const nowIso = () => new Date().toISOString();
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
export const clean = (s) => (s == null ? '' : String(s).replace(/\s+/g, ' ').trim());

export function log(...args) {
  console.log(`[${nowIso()}]`, ...args);
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function writeJsonAtomic(file, obj, pretty = false) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, pretty ? JSON.stringify(obj, null, 1) : JSON.stringify(obj));
  fs.renameSync(tmp, file);
}

export function appendFetchLog(entry) {
  ensureDir(RAW_DIR);
  fs.appendFileSync(path.join(RAW_DIR, 'fetch_log.jsonl'), JSON.stringify({ t: nowIso(), ...entry }) + '\n');
}

// RFC 4180 CSV (UTF-8, LF line ends, header row). Arrays/objects are not expected in cells.
export function csvCell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function writeCsv(file, columns, rows) {
  ensureDir(path.dirname(file));
  const lines = [columns.map(csvCell).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c])).join(','));
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, lines.join('\n') + '\n');
  fs.renameSync(tmp, file);
  return rows.length;
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const header = rows.shift() || [];
  return rows.filter((r) => r.length > 1 || r[0] !== '').map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

export function readCsv(file) {
  return parseCsv(fs.readFileSync(file, 'utf8'));
}

// ---------------------------------------------------------------------------------------------------------
// Scraper loading, throttling and retry
// ---------------------------------------------------------------------------------------------------------

export async function loadGplay() {
  const req = createRequire(path.join(SCRAPER_DIR, 'package.json'));
  const entry = req.resolve('google-play-scraper');
  return (await import(pathToFileURL(entry).href)).default;
}

let gateChain = Promise.resolve();
let lastStart = 0;
export const httpStats = { requests: 0 };

// Global gate: at most one HTTP request start per MIN_GAP_MS, across all concurrent scraper calls.
function gate() {
  const p = gateChain.then(async () => {
    const wait = lastStart + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastStart = Date.now();
    httpStats.requests++;
  });
  gateChain = p.catch(() => {});
  return p;
}

// got options merged into every scraper call. `capture` (optional object) receives the last HTTP status/body,
// which lets callers tell "store returned an empty list" apart from a failure.
export function requestOptions(capture) {
  return {
    retry: { limit: 0 }, // retries are handled by withRetry() so that they are throttled and logged
    timeout: { request: 45000 },
    hooks: {
      beforeRequest: [async () => { await gate(); }],
      afterResponse: [
        (resp) => {
          if (capture) { capture.status = resp.statusCode; capture.body = resp.body; }
          return resp;
        }
      ]
    }
  };
}

let consecutiveFailures = 0;
export class CircuitOpenError extends Error {}

// Retry with exponential backoff (2s, 4s, 8s, 16s, 32s + jitter). 404s are final. If many calls in a row
// fail after all retries we stop instead of hammering the store.
export async function withRetry(label, fn, { retries = 5, baseMs = 2000, isFinal = (e) => e && e.status === 404 } = {}) {
  let attempt = 0;
  for (;;) {
    try {
      const out = await fn(attempt);
      consecutiveFailures = 0;
      return out;
    } catch (e) {
      if (isFinal(e)) { consecutiveFailures = 0; throw e; }
      attempt++;
      if (attempt > retries) {
        consecutiveFailures++;
        if (consecutiveFailures >= 8) throw new CircuitOpenError(`8 consecutive calls failed after retries (last: ${label}: ${e.message}) — stopping`);
        throw e;
      }
      const delay = baseMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 1000);
      log(`retry ${attempt}/${retries} for ${label} in ${delay} ms — ${String(e.message).slice(0, 160)}`);
      await sleep(delay);
    }
  }
}

// Run `worker(item, index)` over items with bounded concurrency (HTTP rate is still limited by the gate).
export async function runPool(items, concurrency, worker) {
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      await worker(items[i], i);
    }
  });
  await Promise.all(runners);
}

// Cache file locations
export const chartFile = (scope, collection, country, tag = '') => path.join(RAW_DIR, tag ? `charts_${tag}` : 'charts', `${scope}__${COLLECTION_LABEL[collection]}__${country}.json`);
export const searchFile = (country, keyword) => path.join(RAW_DIR, 'search', country, `${slug(keyword)}.json`);
export const appFile = (appId) => path.join(RAW_DIR, 'apps', `${appId}.json`);
