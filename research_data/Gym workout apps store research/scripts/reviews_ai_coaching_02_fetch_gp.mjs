// reviews_ai_coaching_02_fetch_gp.mjs — fetch Google Play reviews (country us, lang en) for the
// AI-planner / human-coaching app set with the npm package google-play-scraper (reviews method).
//
// Per app: NEWEST, 6 pages of 150 (about 800-900 newest reviews) and HELPFULNESS, 2 pages of 150
// (about 300 most helpful).  Kept per review: score, date, app version, thumbs-up count, text,
// developer reply text and reply date.
//
// Privacy: reviewer display name, avatar URL and the review permalink are dropped BEFORE anything is
// written to disk; the store's review id is replaced by a short SHA-1 hash (used only to de-duplicate
// the two sort orders).  Because developer replies often greet the reviewer by name, every word of the
// reviewer's display name (3+ letters) is replaced by "[name]" in the reply text, in memory, before
// caching.  E-mail addresses in any text are replaced by "[email]".
//
// Politeness: one request at a time, >= 1.1 s between request starts (shared gate from gp_common.mjs,
// GP_MIN_GAP_MS), exponential back-off with retries, 60 s pause on 403 / 429, page-level cache so a
// rerun never refetches.  Also fetches listing details (score, ratings, histogram) for apps that are
// missing from android/gp_apps_master.json.
//
// Run from a scratch folder:  GP_MIN_GAP_MS=1100 node reviews_ai_coaching_02_fetch_gp.mjs
// Cache: RAW_DIR/gp/{appId}__{sort}__p{n}.json and RAW_DIR/gp_app/{appId}.json (outside the repo)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadGplay, requestOptions, withRetry, sleep, log, readJson, writeJsonAtomic, ensureDir, OUT_DIR } from './gp_common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = process.env.REVIEWS_AI_RAW_DIR || '/tmp/claude-0/s/464126820108/scratchpad/raw/reviews_ai_coaching';
const GP_RAW = path.join(RAW_DIR, 'gp');
const GP_APP_RAW = path.join(RAW_DIR, 'gp_app');
const PLAN = [
  { sortName: 'NEWEST', pages: 6 },
  { sortName: 'HELPFULNESS', pages: 2 }
];

const GENERIC_NAME_TOKENS = new Set(['google', 'user', 'the', 'and', 'app', 'gym', 'fit', 'fitness', 'coach', 'trainer', 'workout', 'for', 'you', 'your', 'not', 'are', 'with', 'this', 'that', 'team', 'support', 'free', 'pro', 'plan', 'premium', 'sorry', 'thank', 'thanks', 'hello', 'dear', 'best', 'good', 'great', 'love', 'happy', 'new', 'one', 'man', 'max', 'will', 'can', 'may', 'ever', 'all', 'any', 'more', 'just', 'real', 'time', 'day', 'big', 'top']);
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function scrubEmails(s) {
  return s == null ? s : String(s).replace(EMAIL_RE, '[email]');
}

// Remove the reviewer's own name from the developer reply ("Hi Anna, thanks ..." -> "Hi [name], thanks ...").
function scrubReply(reply, userName) {
  if (!reply) return reply;
  let out = String(reply);
  const tokens = String(userName || '').split(/[^\p{L}]+/u).filter((t) => t.length >= 3 && !GENERIC_NAME_TOKENS.has(t.toLowerCase()));
  for (const t of tokens) out = out.replace(new RegExp(`(?<![\\p{L}])${escapeRe(t)}(?![\\p{L}])`, 'giu'), '[name]');
  return scrubEmails(out);
}

function slim(r) {
  return {
    rid: crypto.createHash('sha1').update('gp:' + r.id).digest('hex').slice(0, 14),
    date: r.date || null,
    score: r.score,
    version: r.version || null,
    thumbsUp: r.thumbsUp ?? 0,
    text: scrubEmails(r.text || ''),
    replyText: scrubReply(r.replyText, r.userName),
    replyDate: r.replyText ? r.replyDate || null : null
  };
}

const cfg = JSON.parse(fs.readFileSync(path.join(here, 'reviews_ai_coaching_apps.json'), 'utf8'));
const master = new Set((readJson(path.join(OUT_DIR, 'gp_apps_master.json')) || []).map((a) => a.app_id));
const gplay = await loadGplay();
ensureDir(GP_RAW); ensureDir(GP_APP_RAW);

let nReq = 0, nCached = 0;
for (const a of cfg.apps) {
  if (!a.gp_id) continue;
  // listing details for apps that the Google Play datasets do not hold
  if (!master.has(a.gp_id)) {
    const f = path.join(GP_APP_RAW, `${a.gp_id}.json`);
    if (!fs.existsSync(f)) {
      try {
        const d = await withRetry(`app ${a.gp_id}`, () => gplay.app({ appId: a.gp_id, country: 'us', lang: 'en', requestOptions: requestOptions() }));
        nReq++;
        writeJsonAtomic(f, {
          fetched_at_utc: new Date().toISOString(), app_id: a.gp_id, title: d.title, developer: d.developer, score: d.score,
          ratings: d.ratings, reviews: d.reviews, histogram: d.histogram, min_installs: d.minInstalls, max_installs: d.maxInstalls,
          released: d.released, updated: d.updated ? new Date(d.updated).toISOString().slice(0, 10) : null, version: d.version,
          free: d.free, offers_iap: d.offersIAP, iap_range: d.IAPRange, recent_changes: d.recentChanges, summary: d.summary
        }, true);
      } catch (e) { log(`app details failed for ${a.gp_id}: ${String(e.message).slice(0, 160)}`); }
    }
  }
  for (const { sortName, pages } of PLAN) {
    let token = null; let got = 0;
    for (let p = 1; p <= pages; p++) {
      const f = path.join(GP_RAW, `${a.gp_id}__${sortName}__p${p}.json`);
      let page = readJson(f);
      if (page) nCached++;
      else {
        const capture = {};
        const res = await withRetry(`reviews ${a.gp_id} ${sortName} p${p}`, async (attempt) => {
          try {
            return await gplay.reviews({ appId: a.gp_id, sort: gplay.sort[sortName], num: 150, paginate: true, nextPaginationToken: token, country: 'us', lang: 'en', requestOptions: requestOptions(capture) });
          } catch (e) {
            if (capture.status === 403 || capture.status === 429 || /\b(403|429)\b/.test(String(e.message))) { log(`  HTTP ${capture.status || '403/429'} — pausing 60 s`); await sleep(60000); }
            throw e;
          }
        });
        nReq++;
        page = {
          _meta: { app: a.app, app_id: a.gp_id, sort: sortName, page: p, country: 'us', lang: 'en', fetched_at_utc: new Date().toISOString(), n: res.data.length, note: 'reviewer name, avatar and permalink dropped before caching; review id hashed' },
          next_token: res.nextPaginationToken || null,
          reviews: res.data.map(slim)
        };
        writeJsonAtomic(f, page);
      }
      got += page.reviews.length;
      token = page.next_token;
      if (!token || page.reviews.length === 0) break;
    }
    log(`${a.app.padEnd(16)} ${sortName.padEnd(11)} reviews=${got}`);
  }
}
log(`done: ${nReq} requests, ${nCached} cached pages reused`);
