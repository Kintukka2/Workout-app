// Google Play lookups for the AI-planner profile set (apps missing from gp_apps_master.json).
// Run from a scratch folder that has google-play-scraper installed (see README section 2), e.g.
//   cd /tmp/claude-0/s/464126820108/scratchpad/gp-test && node "<DATA>/scripts/ai_planners_gp_lookup.mjs"
// Public Play pages only; 2.5 s between requests; raw results cached outside the repo.
import gplay from 'google-play-scraper';
import fs from 'fs';
const out = '/tmp/claude-0/s/464126820108/scratchpad/raw/profiles_ai_planners/gp/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const terms = ['Thelo AI workout planner','uFit AI gym workout planner','Motra AI workout','Built With Science+','Coachify AI workout planner','Flex AI workout trainer','Aaptiv','SensAI workout planner','Workout Trainer Skimble','HealthMeter fitness nutrition','Gym Bot workout planner','Top Challenger workout','SmartGym gym home workouts','hlth coach','REPP AI personal trainer'];
const res = {};
for (const t of terms) {
  const f = out + 'search_' + t.replace(/[^a-z0-9]+/gi,'_') + '.json';
  let s;
  if (fs.existsSync(f)) s = JSON.parse(fs.readFileSync(f,'utf8'));
  else {
    try { s = await gplay.search({term: t, num: 6, country: 'us', lang: 'en'}); } catch (e) { s = {error: e.message.slice(0,200)}; }
    fs.writeFileSync(f, JSON.stringify(s));
    await sleep(2500);
  }
  res[t] = Array.isArray(s) ? s.map(x => ({appId: x.appId, title: x.title, developer: x.developer, score: x.score})) : s;
  console.log('##', t); if (Array.isArray(s)) for (const x of s.slice(0,5)) console.log('   ', x.appId, '|', x.title, '|', x.developer, '|', x.score); else console.log('   ERR', s.error);
}
// direct app lookup for Evolve
for (const id of ['com.skynetcoaching.expertsystem','com.bws.appv2','com.aaptiv.android','com.skimble.workouts','com.apexfitapp.apexfit','com.todayfitness.coach']) {
  const f = out + 'app_' + id + '.json';
  let a;
  if (fs.existsSync(f)) a = JSON.parse(fs.readFileSync(f,'utf8'));
  else { try { a = await gplay.app({appId: id, country: 'us', lang: 'en'}); } catch (e) { a = {error: e.message.slice(0,200)}; } fs.writeFileSync(f, JSON.stringify(a)); await sleep(2500); }
  console.log('APP', id, '|', a.title, '| dev', a.developer, '| legal', a.developerLegalName, '| installs', a.installs, a.maxInstalls, '| ratings', a.ratings, '| score', a.score, '| IAP', a.IAPRange, '| released', a.released, '| updated', a.updated ? new Date(a.updated).toISOString().slice(0,10) : '', '| v', a.version, a.error || '');
}
