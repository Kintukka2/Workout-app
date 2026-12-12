// Shared helpers for the exercise-library pipeline: reads the curated catalogue
// and the hand-written text overrides. No third-party imports, so both the
// build and the validation script can use it.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const CATALOG_DIR = join(HERE, 'catalog')
export const TEXT_DIR = join(HERE, 'text')

/** Short muscle codes used in the catalogue -> MuscleId. */
export const MUSCLE_CODES = {
  ch: 'chest',
  fd: 'front_delts',
  sd: 'side_delts',
  rd: 'rear_delts',
  bi: 'biceps',
  tri: 'triceps',
  fa: 'forearms',
  tr: 'traps',
  lat: 'lats',
  ub: 'upper_back',
  lb: 'lower_back',
  abs: 'abs',
  obl: 'obliques',
  gl: 'glutes',
  q: 'quads',
  ham: 'hamstrings',
  add: 'adductors',
  abd: 'abductors',
  cal: 'calves',
  neck: 'neck',
}

/** The word in parentheses at the end of a name -> EquipmentId. */
export const EQUIPMENT_WORDS = {
  Barbell: 'barbell',
  Dumbbell: 'dumbbell',
  Kettlebell: 'kettlebell',
  Machine: 'machine',
  Cable: 'cable',
  'Smith Machine': 'smith',
  Band: 'band',
  'EZ Bar': 'ez_bar',
  'Trap Bar': 'trap_bar',
  Plate: 'plate',
  'Medicine Ball': 'medicine_ball',
  'Stability Ball': 'stability_ball',
  Suspension: 'suspension',
  Bodyweight: 'bodyweight',
  Assisted: 'machine',
  Treadmill: 'cardio_machine',
}

export const TRACKING_CODES = {
  wr: 'weight_reps',
  bw: 'bodyweight_reps',
  wbw: 'weighted_bodyweight',
  abw: 'assisted_bodyweight',
  reps: 'reps_only',
  dur: 'duration',
  dd: 'distance_duration',
  wd: 'weight_distance',
}

const MECH = { C: 'compound', I: 'isolation' }
const FORCE = { p: 'push', l: 'pull', s: 'static' }
const LEVEL = { L1: 'beginner', L2: 'intermediate', L3: 'advanced' }

/** Strict label key: case and punctuation do not count. */
export function labelKey(label) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Loose label key: word order and plurals do not count either, so
 * "Barbell Bench Press" equals "Bench Press (Barbell)". The app's importer
 * matches names this way (src/data/library/names.ts), so two exercises must
 * not share a loose key.
 */
export function looseKey(label) {
  const singular = (w) => (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, w.endsWith('ies') ? -3 : -1) + (w.endsWith('ies') ? 'y' : '') : w)
  return labelKey(label)
    .split(' ')
    .filter((w) => w && w !== 'the')
    .map(singular)
    .sort()
    .join(' ')
}

export function slugify(text) {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * "Bench Press (Barbell)" -> "barbell-bench-press"; "Pull Up" -> "pull-up".
 * The equipment word leads, matching the slug style in the Exercise contract.
 */
export function idFromName(name) {
  const m = name.match(/^(.*)\s\(([^()]+)\)$/)
  return m ? slugify(`${m[2]} ${m[1]}`) : slugify(name)
}

function parseMuscles(field, where) {
  const [p, s = ''] = field.split('/')
  const conv = (part) =>
    part
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => {
        const id = MUSCLE_CODES[c]
        if (!id) throw new Error(`${where}: unknown muscle code "${c}"`)
        return id
      })
  return { primary: conv(p), secondary: conv(s) }
}

function parseFlags(field, where) {
  const out = {}
  for (const tok of field.split(/\s+/).filter(Boolean)) {
    let m
    if ((m = tok.match(/^([CI])([pls])?$/))) {
      out.mechanics = MECH[m[1]]
      if (m[2]) out.force = FORCE[m[2]]
    } else if (LEVEL[tok]) out.level = LEVEL[tok]
    else if (tok === 'uni') out.unilateral = true
    else if (tok === 'bilateral') out.unilateral = false
    else if (tok === 'hold') {
      out.tracking = 'duration'
      out.force = 'static'
    } else if ((m = tok.match(/^eq=(.+)$/))) out.equipment = m[1]
    else if ((m = tok.match(/^t=(.+)$/))) {
      if (!TRACKING_CODES[m[1]]) throw new Error(`${where}: unknown tracking code "${m[1]}"`)
      out.tracking = TRACKING_CODES[m[1]]
    } else if ((m = tok.match(/^cat=(.+)$/))) out.category = m[1]
    else if ((m = tok.match(/^pop=(\d+)$/))) out.popularity = Number(m[1])
    else if ((m = tok.match(/^id=(.+)$/))) out.id = m[1]
    else throw new Error(`${where}: unknown flag "${tok}"`)
  }
  return out
}

function parseSources(field, where) {
  const out = { repdb: null, media: null, fedb: null, noMedia: false }
  for (const tok of field.split(/\s+/).filter(Boolean)) {
    let m
    if (tok === '-') continue
    if (tok === 'nomedia') out.noMedia = true
    else if ((m = tok.match(/^r:(.+)$/))) out.repdb = m[1]
    else if ((m = tok.match(/^m:(.+)$/))) {
      // m:<id> uses that RepDB record's frames; m:<id>.<key>,<id>.<key> picks single frames.
      out.media = m[1].split(',').map((part) => {
        const [id, key] = part.split('.')
        return { id, key: key ?? null }
      })
    } else if ((m = tok.match(/^f:(.+)$/))) out.fedb = m[1]
    else throw new Error(`${where}: unknown source token "${tok}"`)
  }
  return out
}

/** Reads every catalogue file and returns the entries in file order. */
export function readCatalog(dir = CATALOG_DIR) {
  const entries = []
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
    let defaults = {}
    const lines = readFileSync(join(dir, file), 'utf8').split('\n')
    lines.forEach((raw, i) => {
      const line = raw.trim()
      const where = `${file}:${i + 1}`
      if (!line || line.startsWith('#')) return
      if (line.startsWith('!')) {
        defaults = parseFlags(line.slice(1), where)
        return
      }
      const parts = line.split('|').map((p) => p.trim())
      if (parts.length < 2) throw new Error(`${where}: expected "Name | muscles | flags | sources | aliases"`)
      const [name, muscles, flags = '', sources = '', aliases = ''] = parts
      const flagValues = { ...defaults, ...parseFlags(flags, where) }
      const word = name.match(/\(([^()]+)\)$/)?.[1]
      const equipment = flagValues.equipment ?? (word ? EQUIPMENT_WORDS[word] : 'bodyweight')
      if (!equipment) throw new Error(`${where}: cannot derive equipment from "(${word})"; add eq=`)
      entries.push({
        where,
        file,
        name,
        id: flagValues.id ?? idFromName(name),
        ...parseMuscles(muscles, where),
        ...flagValues,
        equipment,
        assisted: word === 'Assisted',
        sources: parseSources(sources, where),
        aliases: aliases
          .split(';')
          .map((a) => a.trim())
          .filter(Boolean),
      })
    })
  }
  return entries
}

/**
 * Reads the hand-written text files. Blocks start with "@ Exercise Name";
 * "1. ..." lines are steps, "* ..." lines replace the tips, "+ ..." lines are
 * appended to the tips that came from the source.
 */
export function readTexts(dir = TEXT_DIR) {
  const map = new Map()
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
    let cur = null
    readFileSync(join(dir, file), 'utf8')
      .split('\n')
      .forEach((raw, i) => {
        const line = raw.trim()
        const where = `${file}:${i + 1}`
        if (!line || line.startsWith('#')) return
        if (line.startsWith('@')) {
          const name = line.slice(1).trim()
          if (map.has(name)) throw new Error(`${where}: duplicate text block for "${name}"`)
          cur = { where, steps: [], tips: [], extraTips: [] }
          map.set(name, cur)
          return
        }
        if (!cur) throw new Error(`${where}: text before the first "@ Name" line`)
        let m
        if ((m = line.match(/^\d+\.\s+(.*)$/))) cur.steps.push(m[1])
        else if ((m = line.match(/^\*\s+(.*)$/))) cur.tips.push(m[1])
        else if ((m = line.match(/^\+\s+(.*)$/))) cur.extraTips.push(m[1])
        else throw new Error(`${where}: expected "1. step", "* tip" or "+ tip"`)
      })
  }
  return map
}
