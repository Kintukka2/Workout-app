#!/usr/bin/env node
// Builds the built-in exercise library.
//
//   node scripts/build-exercise-library.mjs [options]
//
//   --repdb <dir>     clone of github.com/RepDB/exercise-dataset
//                     (default: $REPDB_DIR or /home/user/repdb/exercise-dataset)
//   --fedb <dir>      working copy of github.com/yuhonas/free-exercise-db
//                     (default: $FEDB_DIR or /home/user/yuhonas/free-exercise-db)
//   --fedb-media      also ship the free-exercise-db photos mapped in the
//                     catalogue (off by default, see src/data/library/README.md);
//                     missing files are fetched with curl into <fedb>/exercises/
//   --no-media        write the JSON only and leave public/media/ex untouched
//
// Inputs:  scripts/exercise-library/catalog/*.txt  curated names, muscles, sources
//          scripts/exercise-library/text/*.txt     hand-written instructions and tips
//          the cloned source datasets (read-only)
// Outputs: src/data/library/exercises.json         Exercise[]
//          public/media/ex/<id>.webp               160px thumbnail
//          public/media/ex/<id>_1.webp, _2.webp    320px still frames (start, end)

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { labelKey, looseKey, readCatalog, readTexts } from './exercise-library/lib.mjs'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_JSON = join(APP, 'src/data/library/exercises.json')
const OUT_MEDIA = join(APP, 'public/media/ex')
const MEDIA_URL = '/media/ex'
const FEDB_RAW = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises'

const FRAME_PX = 320
const THUMB_PX = 160
const FRAME_WEBP = { quality: 66, effort: 6, smartSubsample: true }
const THUMB_WEBP = { quality: 60, effort: 6, smartSubsample: true }

// ---------------------------------------------------------------- arguments

const argv = process.argv.slice(2)
const flag = (name) => argv.includes(name)
const value = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}
const REPDB_DIR = value('--repdb', process.env.REPDB_DIR ?? '/home/user/repdb/exercise-dataset')
const FEDB_DIR = value('--fedb', process.env.FEDB_DIR ?? '/home/user/yuhonas/free-exercise-db')
const WITH_FEDB_MEDIA = flag('--fedb-media')
const WRITE_MEDIA = !flag('--no-media')

// ------------------------------------------------------------------ sources

if (!existsSync(join(REPDB_DIR, 'exercises.json'))) {
  console.error(`RepDB clone not found at ${REPDB_DIR} (pass --repdb <dir>)`)
  process.exit(1)
}
const repdb = new Map(
  JSON.parse(readFileSync(join(REPDB_DIR, 'exercises.json'), 'utf8')).exercises.map((e) => [e.id, e]),
)

// --------------------------------------------------------------------- text

const GENERIC_STEP =
  /^(repeat\.?|repeat for (the )?(desired|recommended|prescribed|planned)( number of)? (reps|repetitions)( or time)?\.|complete the planned repetitions\.)$/i
const TERSE_STEP = {
  'Alternate.': 'Alternate sides on each rep.',
  'Alternate legs.': 'Alternate legs on each rep.',
  'Return to start.': 'Return to the starting position.',
}

function cleanSentence(text) {
  let s = text.replace(/\s+/g, ' ').replace(/ -- /g, ' \u2014 ').trim()
  if (!/[.?)]$/.test(s)) s += '.'
  return s
}

function cleanSteps(steps) {
  return steps
    .map(cleanSentence)
    .filter((s) => !GENERIC_STEP.test(s))
    .map((s) => TERSE_STEP[s] ?? s)
}

// --------------------------------------------------------------- popularity

const EQUIPMENT_BONUS = {
  barbell: 6,
  dumbbell: 6,
  machine: 5,
  cable: 5,
  cardio_machine: 4,
  bodyweight: 3,
  ez_bar: 1,
  smith: 0,
  trap_bar: 0,
  kettlebell: -2,
  plate: -4,
  other: -4,
  band: -6,
  medicine_ball: -6,
  suspension: -8,
  stability_ball: -8,
}
const CATEGORY_BONUS = { strength: 0, cardio: 0, core: -2, olympic: -6, plyometric: -6, mobility: -10 }
const VARIANT_WORDS =
  /\b(paused?|deficit|spoto|behind the (neck|back)|reverse grip|close grip|wide grip|kickstand|single arm|single leg|decline|heel elevated|kneeling|seated|negative|assisted)\b/gi

/** Sort weight for exercises without a hand-set value. Stays below the staples (60+). */
function heuristicPopularity(ex) {
  let score = 30 + (EQUIPMENT_BONUS[ex.equipment] ?? 0) + (CATEGORY_BONUS[ex.category] ?? 0)
  if (ex.mechanics === 'compound') score += 4
  if (ex.unilateral) score -= 4
  if (ex.level === 'advanced') score -= 6
  if (ex.level === 'beginner') score += 2
  score -= Math.min(9, 3 * (ex.name.match(VARIANT_WORDS)?.length ?? 0))
  if ((ex.aliases?.length ?? 0) >= 3) score += 3
  if (ex.media) score += 2
  return Math.max(5, Math.min(58, score))
}

// ---------------------------------------------------------------- resolving

function defaultTracking(entry, category) {
  if (entry.assisted) return 'assisted_bodyweight'
  if (category === 'cardio') return 'distance_duration'
  if (category === 'mobility') return 'duration'
  if (entry.equipment === 'band') return 'reps_only'
  if (['bodyweight', 'suspension', 'stability_ball'].includes(entry.equipment)) return 'bodyweight_reps'
  return 'weight_reps'
}

/** Frame sources for one entry: [{ kind: 'repdb' | 'fedb', file }]. */
function frameSources(entry, record) {
  const { sources } = entry
  const fromRecord = (id, key) => {
    const rec = repdb.get(id)
    if (!rec) throw new Error(`${entry.where}: media refers to unknown RepDB id "${id}"`)
    const flat = rec.images?.flat ?? {}
    const keys = key ? [key] : 'start' in flat ? ['start', 'peak'] : ['main']
    return keys.map((k) => {
      if (!flat[k]) throw new Error(`${entry.where}: RepDB "${id}" has no "${k}" image`)
      return { kind: 'repdb', file: join(REPDB_DIR, flat[k]) }
    })
  }
  if (sources.media) return sources.media.flatMap(({ id, key }) => fromRecord(id, key))
  // "nomedia" drops the picture of the r: record only (its art shows something else).
  if (record && !sources.noMedia) return fromRecord(record.id, null)
  if (sources.fedb && WITH_FEDB_MEDIA) {
    return [0, 1].map((n) => ({ kind: 'fedb', file: join(FEDB_DIR, 'exercises', sources.fedb, `${n}.jpg`), fedb: `${sources.fedb}/${n}.jpg` }))
  }
  return []
}

const texts = readTexts()
const usedTexts = new Set()
const problems = []
const jobs = [] // media work: { id, frames }

const exercises = readCatalog().map((entry) => {
  const record = entry.sources.repdb ? repdb.get(entry.sources.repdb) : null
  if (entry.sources.repdb && !record) throw new Error(`${entry.where}: unknown RepDB id "${entry.sources.repdb}"`)

  const override = texts.get(entry.name)
  if (override) usedTexts.add(entry.name)

  // Classification comes from the catalogue alone; the source records only
  // supply text and pictures.
  const category = entry.category ?? 'strength'
  const { mechanics, force, level } = entry
  const unilateral = entry.unilateral ?? false
  const tracking = entry.tracking ?? defaultTracking(entry, category)
  if (!level) problems.push(`${entry.where}: "${entry.name}" has no level (L1, L2 or L3)`)
  if (!mechanics && !['cardio', 'mobility'].includes(category)) {
    problems.push(`${entry.where}: "${entry.name}" has no mechanics flag (C or I)`)
  }

  const instructions = override?.steps.length ? override.steps.map(cleanSentence) : cleanSteps(record?.instructions_en ?? [])
  const tips = (override?.tips.length ? override.tips : [...(record?.tips_en ?? []), ...(override?.extraTips ?? [])])
    .map(cleanSentence)
    .slice(0, 3)
  if (instructions.length < 2) problems.push(`${entry.where}: "${entry.name}" has ${instructions.length} instruction step(s)`)
  if (tips.length < 2) problems.push(`${entry.where}: "${entry.name}" has ${tips.length} tip(s)`)

  const frames = frameSources(entry, record)
  let media
  if (frames.length) {
    media = { thumb: `${MEDIA_URL}/${entry.id}.webp`, frames: frames.map((_, i) => `${MEDIA_URL}/${entry.id}_${i + 1}.webp`) }
    jobs.push({ id: entry.id, frames })
  }
  const usesRepdbText = Boolean(record) && !(override?.steps.length && override?.tips.length)
  const usesRepdb = usesRepdbText || frames.some((f) => f.kind === 'repdb')
  const source = usesRepdb ? 'repdb' : frames.some((f) => f.kind === 'fedb') ? 'free-exercise-db' : 'soma'

  // An alias that only repeats the name in other punctuation adds nothing.
  const seen = new Set([labelKey(entry.name)])
  const aliases = entry.aliases.filter((a) => (seen.has(labelKey(a)) ? false : seen.add(labelKey(a))))

  const ex = {
    id: entry.id,
    name: entry.name,
    ...(aliases.length ? { aliases } : {}),
    category,
    equipment: entry.equipment,
    primary: entry.primary,
    secondary: entry.secondary.filter((m) => !entry.primary.includes(m)),
    ...(mechanics ? { mechanics } : {}),
    ...(force ? { force } : {}),
    level,
    tracking,
    ...(unilateral ? { unilateral: true } : {}),
    instructions,
    tips,
    ...(media ? { media } : {}),
    source,
  }
  ex.popularity = entry.popularity ?? heuristicPopularity(ex)
  return ex
})

// ------------------------------------------------------------ sanity checks

{
  const ids = new Map()
  const labels = new Map() // loose key of a name or alias -> [label, exercise name]
  for (const ex of exercises) {
    if (ids.has(ex.id)) problems.push(`duplicate id "${ex.id}" ("${ids.get(ex.id)}" and "${ex.name}")`)
    ids.set(ex.id, ex.name)
    for (const label of [ex.name, ...(ex.aliases ?? [])]) {
      const key = looseKey(label)
      const other = labels.get(key)
      if (other && other[1] !== ex.name) {
        problems.push(`"${label}" (${ex.name}) reads the same as "${other[0]}" (${other[1]})`)
      }
      labels.set(key, [label, ex.name])
    }
  }
  for (const name of texts.keys()) {
    if (!usedTexts.has(name)) problems.push(`${texts.get(name).where}: text block "${name}" matches no catalogue entry`)
  }
}
if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s); nothing written.`)
  process.exit(1)
}

// -------------------------------------------------------------------- media

async function writeMedia() {
  mkdirSync(OUT_MEDIA, { recursive: true })
  for (const f of readdirSync(OUT_MEDIA)) if (f.endsWith('.webp')) rmSync(join(OUT_MEDIA, f))

  for (const job of jobs) {
    for (const frame of job.frames) {
      if (frame.kind !== 'fedb' || existsSync(frame.file)) continue
      mkdirSync(dirname(frame.file), { recursive: true })
      execFileSync('curl', ['-fsSL', '--max-time', '60', '-o', frame.file, `${FEDB_RAW}/${frame.fedb}`])
    }
  }

  const one = async (job) => {
    for (const [i, frame] of job.frames.entries()) {
      // RepDB art is square; photos keep their own aspect ratio.
      await sharp(frame.file)
        .resize(FRAME_PX, FRAME_PX, { fit: 'inside', kernel: 'lanczos3' })
        .webp(FRAME_WEBP)
        .toFile(join(OUT_MEDIA, `${job.id}_${i + 1}.webp`))
    }
    const last = job.frames[job.frames.length - 1]
    await sharp(last.file)
      .resize(THUMB_PX, THUMB_PX, { fit: 'cover', position: last.kind === 'fedb' ? sharp.strategy.attention : 'centre', kernel: 'lanczos3' })
      .webp(THUMB_WEBP)
      .toFile(join(OUT_MEDIA, `${job.id}.webp`))
  }
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await one(job)
    }),
  )
}

// ------------------------------------------------------------------- output

// Pictures first, so the JSON never points at files a failed run did not write.
if (WRITE_MEDIA) await writeMedia()

exercises.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
mkdirSync(dirname(OUT_JSON), { recursive: true })
writeFileSync(OUT_JSON, `[\n${exercises.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`)

const files = existsSync(OUT_MEDIA) ? readdirSync(OUT_MEDIA).filter((f) => f.endsWith('.webp')) : []
const bytes = files.reduce((sum, f) => sum + statSync(join(OUT_MEDIA, f)).size, 0)
const bySource = {}
for (const ex of exercises) bySource[ex.source] = (bySource[ex.source] ?? 0) + 1
console.log(`exercises: ${exercises.length}  (${Object.entries(bySource).map(([k, v]) => `${k} ${v}`).join(', ')})`)
console.log(`with media: ${exercises.filter((e) => e.media).length}  hand-set popularity: ${exercises.filter((e) => e.popularity >= 60).length}`)
console.log(`json: ${(statSync(OUT_JSON).size / 1024).toFixed(0)} KB  ->  ${OUT_JSON}`)
console.log(`media: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MB  ->  ${OUT_MEDIA}${WRITE_MEDIA ? '' : '  (not rebuilt)'}`)
