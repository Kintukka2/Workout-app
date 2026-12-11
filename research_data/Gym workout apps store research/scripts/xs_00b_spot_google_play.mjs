// Spot checks on Google Play with google-play-scraper (methods app / search), cached and throttled.
// Usage: node spot_gp.mjs <scraper_dir> <cache_dir> <jobs.tsv> [app|search]
//   app jobs:    ios_app_id <TAB> package_guess
//   search jobs: ios_app_id <TAB> search term
// Politeness: one request every 1.3 s, 60 s back-off on 403/429, every answer cached (also "not found").
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [scraperDir, cacheDir, jobsFile, mode = 'app'] = process.argv.slice(2);
const gplay = (await import(pathToFileURL(path.join(scraperDir, 'node_modules', 'google-play-scraper', 'index.js')).href)).default;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const safe = (s) => s.replace(/[^A-Za-z0-9._-]+/g, '_');
const strip = (d) => { for (const k of ['developerEmail', 'developerAddress', 'comments', 'descriptionHTML', 'screenshots', 'headerImage', 'video', 'videoImage', 'previewVideo']) delete d[k]; return d; };
fs.mkdirSync(path.join(cacheDir, mode === 'app' ? 'gp_app' : 'gp_search'), { recursive: true });
for (const line of fs.readFileSync(jobsFile, 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [iosId, value] = line.split('\t');
  const fn = path.join(cacheDir, mode === 'app' ? 'gp_app' : 'gp_search', safe(value) + '.json');
  let rec;
  if (fs.existsSync(fn)) rec = JSON.parse(fs.readFileSync(fn, 'utf8'));
  else {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (mode === 'app') {
          const d = strip(await gplay.app({ appId: value, country: 'us', lang: 'en' }));
          rec = { status: 'ok', value, fetched_at_utc: new Date().toISOString(), data: d };
        } else {
          const d = await gplay.search({ term: value, num: 10, country: 'us', lang: 'en' });
          rec = { status: 'ok', value, fetched_at_utc: new Date().toISOString(), data: d.map((x) => ({ appId: x.appId, title: x.title, developer: x.developer, score: x.score })) };
        }
        break;
      } catch (e) {
        const msg = String(e && e.message || e).slice(0, 200);
        if (/\b(403|429)\b/.test(msg)) { console.log('  back-off 60 s:', msg); await sleep(60000); continue; }
        rec = { status: /404|not found/i.test(msg) ? 'not_found' : 'error', value, fetched_at_utc: new Date().toISOString(), error: msg };
        break;
      }
    }
    fs.writeFileSync(fn, JSON.stringify(rec));
    await sleep(1300);
  }
  if (mode === 'app') {
    if (rec.status === 'ok') { const d = rec.data; console.log(`HIT  ${iosId} ${value} -> ${d.title} | ${d.developer} | web=${d.developerWebsite || ''} | installs=${d.maxInstalls} | ratings=${d.ratings} | score=${d.score && d.score.toFixed(2)} | released=${d.released} | genre=${d.genre}`); }
    else console.log(`MISS ${iosId} ${value} (${rec.status}${rec.error ? ': ' + rec.error.slice(0, 60) : ''})`);
  } else {
    if (rec.status === 'ok') console.log(`SEARCH ${iosId} "${value}" -> ` + rec.data.slice(0, 6).map((x) => `${x.appId} [${x.title} / ${x.developer}]`).join(' ; '));
    else console.log(`SEARCH ${iosId} "${value}" ${rec.status} ${rec.error || ''}`);
  }
}
