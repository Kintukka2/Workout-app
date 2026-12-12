/**
 * Exercise-name matching for imports and search.
 *
 * Other apps name the same lift in different ways: `Bench Press (Barbell)`,
 * `Barbell Bench Press`, `BB Bench`, `Pull-Ups`, `Pullup`. Names are reduced
 * to tokens (lower-case, no punctuation, singular, common abbreviations
 * expanded) and compared two ways: with the tokens sorted, which ignores word
 * order, and with the tokens run together, which ignores where the spaces are.
 */
import type { EquipmentId, Exercise } from '../types'

const SYNONYMS: Record<string, string> = {
  db: 'dumbbell',
  dumbell: 'dumbbell',
  dumbbells: 'dumbbell',
  dumbells: 'dumbbell',
  bb: 'barbell',
  barbells: 'barbell',
  kb: 'kettlebell',
  kettlebells: 'kettlebell',
  flye: 'fly',
  flyes: 'fly',
  flies: 'fly',
  abs: 'ab',
  one: 'single',
  '1': 'single',
  bw: 'bodyweight',
  calves: 'calf',
}

/** Singular form of a word, good enough for exercise names: curls, presses, crunches, flies. */
export function singular(word: string): string {
  if (word.length <= 3) return word
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`
  if (word.endsWith('sses') || word.endsWith('ches') || word.endsWith('shes') || word.endsWith('xes')) {
    return word.slice(0, -2)
  }
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) {
    return word.slice(0, -1)
  }
  return word
}

/** One search or match token: lower-case, no accents, abbreviation expanded, singular. */
export function normalizeToken(raw: string): string {
  const token = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  return SYNONYMS[token] ?? singular(token)
}

/** A name as a list of normalised tokens, in order. Filler words are dropped. */
export function nameTokens(name: string): string[] {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((t) => t.length > 0 && t !== 'the')
    .map(normalizeToken)
}

/** Word-order-independent key: `Bench Press (Barbell)` and `Barbell Bench Press` share it. */
export function sortedNameKey(name: string): string {
  return nameTokens(name).sort().join(' ')
}

/** Spacing-independent key: `Push Up`, `Push-Up` and `Pushup` share it. */
export function squashedNameKey(name: string): string {
  return nameTokens(name).join('')
}

/** Words that name equipment or a loading variant rather than the movement. */
const QUALIFIERS = new Set([
  'barbell',
  'dumbbell',
  'kettlebell',
  'machine',
  'cable',
  'smith',
  'band',
  'bodyweight',
  'plate',
  'weighted',
  'ez',
  'bar',
  'trap',
  'hex',
  'lever',
  'loaded',
])

const EQUIPMENT_TOKENS: Record<EquipmentId, string[]> = {
  barbell: ['barbell'],
  dumbbell: ['dumbbell'],
  kettlebell: ['kettlebell'],
  machine: ['machine', 'lever', 'plate', 'loaded'],
  cable: ['cable'],
  smith: ['smith', 'machine'],
  bodyweight: ['bodyweight', 'weighted'],
  band: ['band'],
  ez_bar: ['ez', 'bar'],
  trap_bar: ['trap', 'bar', 'hex'],
  plate: ['plate'],
  medicine_ball: [],
  stability_ball: [],
  suspension: [],
  cardio_machine: ['machine'],
  other: [],
}

function splitQualifiers(tokens: readonly string[]): { core: string; qualifiers: string[] } {
  const core: string[] = []
  const qualifiers: string[] = []
  for (const token of tokens) (QUALIFIERS.has(token) ? qualifiers : core).push(token)
  return { core: core.sort().join(' '), qualifiers }
}

export interface NameMatcher {
  /** The exercise a name refers to, or `undefined` when nothing matches well enough. */
  match(name: string): Exercise | undefined
}

/**
 * Builds a matcher over a set of exercises.
 *
 * Matching order
 * 1. The name or an alias matches exactly (ignoring case, punctuation, word
 *    order, plurals and spacing). Names win over aliases; between equal
 *    candidates the more popular exercise wins.
 * 2. The movement words match and the equipment is compatible: `Hip Thrust`
 *    finds `Hip Thrust (Barbell)`, and `Plank (Bodyweight)` finds `Plank`.
 */
export function createNameMatcher(exercises: readonly Exercise[]): NameMatcher {
  const ordered = [...exercises].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
  const exact = new Map<string, Exercise>()
  const byCore = new Map<string, { exercise: Exercise; qualifiers: string[] }[]>()

  const addExact = (name: string, exercise: Exercise): void => {
    for (const key of [`s:${sortedNameKey(name)}`, `q:${squashedNameKey(name)}`]) {
      if (key.length > 2 && !exact.has(key)) exact.set(key, exercise)
    }
  }
  const addCore = (name: string, exercise: Exercise): void => {
    const { core, qualifiers } = splitQualifiers(nameTokens(name))
    if (!core) return
    const list = byCore.get(core)
    const entry = { exercise, qualifiers }
    if (list) list.push(entry)
    else byCore.set(core, [entry])
  }

  // Names first so that a real name always beats another exercise's alias.
  for (const exercise of ordered) addExact(exercise.name, exercise)
  for (const exercise of ordered) for (const alias of exercise.aliases ?? []) addExact(alias, exercise)
  for (const exercise of ordered) addCore(exercise.name, exercise)
  for (const exercise of ordered) for (const alias of exercise.aliases ?? []) addCore(alias, exercise)

  return {
    match(name: string): Exercise | undefined {
      const tokens = nameTokens(name)
      if (tokens.length === 0) return undefined
      const hit = exact.get(`s:${[...tokens].sort().join(' ')}`) ?? exact.get(`q:${tokens.join('')}`)
      if (hit) return hit

      const { core, qualifiers } = splitQualifiers(tokens)
      const candidates = byCore.get(core)
      if (!core || !candidates) return undefined
      if (qualifiers.length === 0) {
        // No equipment named: take the most popular exercise with these movement words.
        return candidates[0]?.exercise
      }
      // Equipment named: it must agree with the candidate's own equipment.
      for (const candidate of candidates) {
        const allowed = new Set([...candidate.qualifiers, ...EQUIPMENT_TOKENS[candidate.exercise.equipment]])
        if (qualifiers.every((q) => allowed.has(q))) return candidate.exercise
      }
      return undefined
    },
  }
}
