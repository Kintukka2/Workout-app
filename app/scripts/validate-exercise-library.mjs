#!/usr/bin/env node
// Validates src/data/library/exercises.json against the contract in
// src/data/types and prints coverage tables.
//
//   node scripts/validate-exercise-library.mjs [--quiet] [--import-names <file> ...]
//
//   --quiet                 errors and the summary line only, no tables
//   --import-names <file>   a text file with one exercise name per line (for
//                           example the names another tracker exports); reports
//                           how many are a library name or alias
//
// Exits with status 1 when a check fails.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EQUIPMENT_WORDS, labelKey, looseKey } from './exercise-library/lib.mjs'

const APP = join(dirname(fileURLToPath(import.meta.url)), '..')
const JSON_PATH = join(APP, 'src/data/library/exercises.json')
const PUBLIC_DIR = join(APP, 'public')
const MEDIA_DIR = join(PUBLIC_DIR, 'media/ex')
const TAXONOMY = join(APP, 'src/data/types/taxonomy.ts')
const APP_MATCHER = join(APP, 'src/data/library/names.ts')
const MAX_MEDIA_BYTES = 120 * 1024

const argv = process.argv.slice(2)
const QUIET = argv.includes('--quiet')
const importFiles = argv.flatMap((a, i) => (a === '--import-names' && argv[i + 1] ? [argv[i + 1]] : []))

// The vocabulary comes straight from the TypeScript source. Node 22.18+ can
// import it as is; older versions fall back to reading the `as const` arrays.
async function loadTaxonomy() {
  try {
    return await import(TAXONOMY)
  } catch {
    const src = readFileSync(TAXONOMY, 'utf8')
    const list = (name) => {
      const body = src.match(new RegExp(`export const ${name} = \\[([^\\]]*)\\]`))?.[1]
      if (!body) throw new Error(`cannot read ${name} from taxonomy.ts`)
      return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1])
    }
    return {
      MUSCLE_IDS: list('MUSCLE_IDS'),
      EQUIPMENT_IDS: list('EQUIPMENT_IDS'),
      TRACKING_TYPES: list('TRACKING_TYPES'),
      EXERCISE_CATEGORIES: list('EXERCISE_CATEGORIES'),
    }
  }
}
const { MUSCLE_IDS, EQUIPMENT_IDS, TRACKING_TYPES, EXERCISE_CATEGORIES } = await loadTaxonomy()

const MECHANICS = ['compound', 'isolation']
const FORCES = ['push', 'pull', 'static']
const LEVELS = ['beginner', 'intermediate', 'advanced']
const SOURCES = ['repdb', 'free-exercise-db', 'soma']
const KEYS = new Set([
  'id', 'name', 'aliases', 'category', 'equipment', 'primary', 'secondary', 'mechanics', 'force', 'level',
  'tracking', 'unilateral', 'instructions', 'tips', 'media', 'source', 'popularity', 'isCustom', 'archived',
])

// Lifts the library must always contain, by exact name.
const STAPLES = [
  'Bench Press (Barbell)', 'Bench Press (Dumbbell)', 'Incline Bench Press (Barbell)', 'Incline Bench Press (Dumbbell)',
  'Decline Bench Press (Barbell)', 'Chest Fly (Dumbbell)', 'Chest Fly (Machine)', 'Pec Deck (Machine)', 'Cable Crossover',
  'Squat (Barbell)', 'Deadlift (Barbell)', 'Overhead Press (Barbell)', 'Bent Over Row (Barbell)', 'Pull Up', 'Chin Up',
  'Chest Dip', 'Triceps Dip', 'Lat Pulldown (Cable)', 'Seated Row (Cable)', 'Leg Press (Machine)', 'Leg Extension (Machine)',
  'Lying Leg Curl (Machine)', 'Seated Leg Curl (Machine)', 'Romanian Deadlift (Barbell)', 'Bulgarian Split Squat (Dumbbell)',
  'Hip Thrust (Barbell)', 'Lateral Raise (Dumbbell)', 'Face Pull (Cable)', 'Bicep Curl (Barbell)', 'Bicep Curl (Dumbbell)',
  'Hammer Curl (Dumbbell)', 'Triceps Pushdown (Cable)', 'Triceps Rope Pushdown (Cable)', 'Overhead Triceps Extension (Cable)',
  'Skullcrusher (EZ Bar)', 'Standing Calf Raise (Machine)', 'Seated Calf Raise (Machine)', 'Calf Press on Leg Press', 'Plank',
  'Cable Crunch', 'Shrug (Barbell)', 'Shrug (Dumbbell)', 'Back Extension', 'Glute Kickback (Cable)',
]

const errors = []
const warnings = []
const fail = (msg) => errors.push(msg)
const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v === v.trim()

let exercises
try {
  exercises = JSON.parse(readFileSync(JSON_PATH, 'utf8'))
} catch (e) {
  console.error(`cannot read ${JSON_PATH}: ${e.message}`)
  process.exit(1)
}
if (!Array.isArray(exercises) || exercises.length === 0) {
  console.error('exercises.json must be a non-empty array')
  process.exit(1)
}

const ids = new Map()
const names = new Map()
const labels = new Map()
const strictLabels = new Set()
const referenced = new Set()

for (const [i, ex] of exercises.entries()) {
  const at = `#${i} ${ex?.id ?? '?'}`
  if (typeof ex !== 'object' || ex === null) {
    fail(`${at}: not an object`)
    continue
  }
  for (const k of Object.keys(ex)) if (!KEYS.has(k)) fail(`${at}: unknown field "${k}"`)

  // identity
  if (!isText(ex.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ex.id)) fail(`${at}: id is not a lower-case slug`)
  if (ids.has(ex.id)) fail(`${at}: duplicate id (also #${ids.get(ex.id)})`)
  ids.set(ex.id, i)
  if (!isText(ex.name)) fail(`${at}: missing name`)
  else {
    const key = ex.name.toLowerCase()
    if (names.has(key)) fail(`${at}: duplicate name "${ex.name}"`)
    names.set(key, i)
  }
  if (ex.aliases !== undefined && (!Array.isArray(ex.aliases) || ex.aliases.length === 0 || !ex.aliases.every(isText))) {
    fail(`${at}: aliases must be a non-empty list of strings when present`)
  }
  for (const label of [ex.name, ...(ex.aliases ?? [])]) {
    if (!isText(label)) continue
    // Loose key: word order and plurals do not count, as in the app's importer.
    const key = looseKey(label)
    if (labels.has(key) && labels.get(key) !== ex.id) fail(`${at}: "${label}" also names ${labels.get(key)}`)
    labels.set(key, ex.id)
    strictLabels.add(labelKey(label))
  }

  // enums
  if (!EXERCISE_CATEGORIES.includes(ex.category)) fail(`${at}: category "${ex.category}"`)
  if (!EQUIPMENT_IDS.includes(ex.equipment)) fail(`${at}: equipment "${ex.equipment}"`)
  if (!TRACKING_TYPES.includes(ex.tracking)) fail(`${at}: tracking "${ex.tracking}"`)
  if (ex.mechanics !== undefined && !MECHANICS.includes(ex.mechanics)) fail(`${at}: mechanics "${ex.mechanics}"`)
  if (ex.force !== undefined && !FORCES.includes(ex.force)) fail(`${at}: force "${ex.force}"`)
  if (!LEVELS.includes(ex.level)) fail(`${at}: level "${ex.level}"`)
  if (ex.unilateral !== undefined && typeof ex.unilateral !== 'boolean') fail(`${at}: unilateral must be a boolean`)
  if (!SOURCES.includes(ex.source)) fail(`${at}: source "${ex.source}"`)
  if (!Number.isInteger(ex.popularity) || ex.popularity < 0 || ex.popularity > 100) fail(`${at}: popularity "${ex.popularity}"`)
  if (ex.isCustom || ex.archived) fail(`${at}: built-in entries cannot be custom or archived`)
  if (ex.mechanics === undefined && !['cardio', 'mobility'].includes(ex.category)) fail(`${at}: mechanics missing`)

  // muscles
  const primary = Array.isArray(ex.primary) ? ex.primary : []
  const secondary = Array.isArray(ex.secondary) ? ex.secondary : null
  if (primary.length < 1 || primary.length > 2) fail(`${at}: needs one or two primary muscles`)
  if (!secondary) fail(`${at}: secondary must be an array`)
  const all = [...primary, ...(secondary ?? [])]
  for (const m of all) if (!MUSCLE_IDS.includes(m)) fail(`${at}: muscle "${m}"`)
  if (new Set(all).size !== all.length) fail(`${at}: a muscle is listed twice`)

  // equipment named in the title must agree with the equipment field
  const word = typeof ex.name === 'string' ? ex.name.match(/\(([^()]+)\)$/)?.[1] : undefined
  if (word && EQUIPMENT_WORDS[word] && EQUIPMENT_WORDS[word] !== ex.equipment) {
    fail(`${at}: name says "${word}" but equipment is "${ex.equipment}"`)
  }

  // text
  if (!Array.isArray(ex.instructions) || ex.instructions.length < 2 || !ex.instructions.every(isText)) {
    fail(`${at}: needs at least two instruction steps`)
  }
  if (!Array.isArray(ex.tips) || ex.tips.length < 2 || ex.tips.length > 3 || !ex.tips.every(isText)) {
    fail(`${at}: needs two or three tips`)
  }
  for (const line of [...(ex.instructions ?? []), ...(ex.tips ?? [])]) {
    if (typeof line !== 'string') continue
    if (!/[.?)]$/.test(line)) fail(`${at}: text does not end with punctuation: "${line}"`)
    if (/!|\s{2,}| -- /.test(line)) fail(`${at}: untidy text: "${line}"`)
  }

  // media
  if (ex.media !== undefined) {
    const { thumb, anim, frames, ...rest } = ex.media
    if (Object.keys(rest).length) fail(`${at}: unknown media field(s) ${Object.keys(rest).join(', ')}`)
    const paths = [thumb, anim, ...(frames ?? [])].filter((p) => p !== undefined)
    if (!thumb) fail(`${at}: media without a thumbnail`)
    if (!anim && !(Array.isArray(frames) && frames.length >= 1)) fail(`${at}: media without an animation or frames`)
    for (const p of paths) {
      if (typeof p !== 'string' || !p.startsWith(`/media/ex/${ex.id}`)) {
        fail(`${at}: media path "${p}" is not /media/ex/${ex.id}...`)
        continue
      }
      const file = join(PUBLIC_DIR, p)
      referenced.add(file)
      if (!existsSync(file)) fail(`${at}: missing media file ${p}`)
      else if (statSync(file).size > MAX_MEDIA_BYTES) warnings.push(`${at}: ${p} is over 120 KB`)
    }
  }
}

for (const name of STAPLES) if (!names.has(name.toLowerCase())) fail(`staple lift missing: "${name}"`)

// files on disk that nothing refers to
const onDisk = existsSync(MEDIA_DIR) ? readdirSync(MEDIA_DIR).map((f) => join(MEDIA_DIR, f)) : []
for (const file of onDisk) if (!referenced.has(file)) fail(`unreferenced media file ${file.slice(PUBLIC_DIR.length)}`)
const mediaBytes = onDisk.reduce((sum, f) => sum + statSync(f).size, 0)

// ------------------------------------------------------------------ report

const count = (pick) => {
  const map = new Map()
  for (const ex of exercises) for (const key of [pick(ex)].flat()) map.set(key, (map.get(key) ?? 0) + 1)
  return map
}
const table = (title, order, columns) => {
  console.log(`\n${title}`)
  for (const key of order) {
    const cells = columns.map(([label, map]) => `${label} ${String(map.get(key) ?? 0).padStart(3)}`)
    console.log(`  ${String(key).padEnd(20)} ${cells.join('   ')}`)
  }
}

if (!QUIET) {
  const withMedia = exercises.filter((e) => e.media)
  table('Coverage by muscle', MUSCLE_IDS, [
    ['primary', count((e) => e.primary)],
    ['secondary', count((e) => e.secondary)],
    ['with media', count((e) => (e.media ? e.primary : []))],
  ])
  table('Coverage by equipment', EQUIPMENT_IDS, [
    ['exercises', count((e) => e.equipment)],
    ['with media', count((e) => (e.media ? e.equipment : []))],
  ])
  table('By category', EXERCISE_CATEGORIES, [['exercises', count((e) => e.category)]])
  table('By tracking type', TRACKING_TYPES, [['exercises', count((e) => e.tracking)]])
  table('By level', LEVELS, [['exercises', count((e) => e.level)]])
  table('By source', SOURCES, [
    ['exercises', count((e) => e.source)],
    ['with media', count((e) => (e.media ? e.source : []))],
  ])
  console.log(
    `\nMedia: ${withMedia.length} of ${exercises.length} exercises, ${onDisk.length} files, ` +
      `${(mediaBytes / 1024 / 1024).toFixed(2)} MB, largest ${(Math.max(0, ...onDisk.map((f) => statSync(f).size)) / 1024).toFixed(1)} KB`,
  )
  console.log(
    `Aliases: ${exercises.reduce((n, e) => n + (e.aliases?.length ?? 0), 0)} on ${exercises.filter((e) => e.aliases).length} exercises; ` +
      `unilateral: ${exercises.filter((e) => e.unilateral).length}; hand-set popularity (60+): ${exercises.filter((e) => e.popularity >= 60).length}`,
  )
}

// The app resolves imported names with src/data/library/names.ts. When that
// module can be loaded, every name and alias must come back as its own exercise.
let appMatcher = null
try {
  appMatcher = (await import(APP_MATCHER)).createNameMatcher(exercises)
} catch {
  if (!QUIET) console.log('\n(app name matcher not loadable; skipped the round-trip check)')
}
if (appMatcher) {
  for (const ex of exercises) {
    for (const label of [ex.name, ...(ex.aliases ?? [])]) {
      const hit = appMatcher.match(label)
      if (hit?.id !== ex.id) fail(`${ex.id}: the app matcher resolves "${label}" to ${hit?.id ?? 'nothing'}`)
    }
  }
}

for (const file of importFiles) {
  const wanted = readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean)
  const missing = wanted.filter((n) => !labels.has(looseKey(n)))
  console.log(`\n${file}: ${wanted.length - missing.length} of ${wanted.length} names are a library name or alias`)
  if (appMatcher) {
    const guessed = missing.filter((n) => appMatcher.match(n))
    if (guessed.length) console.log(`  the app matcher also finds a near match for: ${guessed.join(' | ')}`)
  }
  if (missing.length && !QUIET) console.log(`  not in the library: ${missing.join(' | ')}`)
}

for (const w of warnings) console.warn(`warning: ${w}`)
if (errors.length) {
  console.error(`\n${errors.join('\n')}\n\n${errors.length} error(s) in ${exercises.length} exercises`)
  process.exit(1)
}
console.log(`\nOK: ${exercises.length} exercises, ${ids.size} unique ids, ${strictLabels.size} names and aliases, no errors`)
