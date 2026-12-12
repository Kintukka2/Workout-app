/**
 * The tools: what each is called, where it lives and how it is grouped on
 * the grid. The address of a tool is `/tools/<id>`; the ids are stable, so
 * other features can link to them, and the aliases catch the obvious
 * alternatives.
 *
 * A calculator that takes a weight accepts it in the address in kilograms:
 * `/tools/plates?kg=102.5`, `/tools/warm-up?kg=100`,
 * `/tools/one-rep-max?kg=100&reps=5`.
 */
import { ArrowLeftRight, Calculator, Disc3, Flame, Grid3x3, Ruler, Timer, TrendingUp, Trophy, Watch, type LucideIcon } from 'lucide-react'

export type ToolGroup = 'strength' | 'time' | 'body' | 'utility'

export interface ToolDef {
  id: string
  name: string
  /** One line for the grid. */
  summary: string
  icon: LucideIcon
  group: ToolGroup
  /** Other addresses that lead here. */
  aliases: readonly string[]
}

export const TOOL_GROUPS: readonly { id: ToolGroup; name: string }[] = [
  { id: 'strength', name: 'Strength' },
  { id: 'time', name: 'Timers' },
  { id: 'body', name: 'Body and fuel' },
  { id: 'utility', name: 'Utility' },
]

export const TOOLS: readonly ToolDef[] = [
  {
    id: 'one-rep-max',
    name: '1RM calculator',
    summary: 'Seven formulas and a percentage table',
    icon: Calculator,
    group: 'strength',
    aliases: ['1rm', 'e1rm', 'orm', 'one-rm', 'max'],
  },
  {
    id: 'plates',
    name: 'Plate calculator',
    summary: 'What to load on each side',
    icon: Disc3,
    group: 'strength',
    aliases: ['plate', 'plate-calculator', 'barbell'],
  },
  {
    id: 'warm-up',
    name: 'Warm-up',
    summary: 'A ramp to the working weight',
    icon: TrendingUp,
    group: 'strength',
    aliases: ['warmup', 'warm-ups', 'warmups'],
  },
  {
    id: 'standards',
    name: 'Strength standards',
    summary: 'Where a lift stands. Estimates.',
    icon: Trophy,
    group: 'strength',
    aliases: ['strength-standards', 'levels'],
  },
  {
    id: 'rpe',
    name: 'RPE chart',
    summary: 'Effort and reps as a share of 1RM',
    icon: Grid3x3,
    group: 'strength',
    aliases: ['rpe-chart', 'rir'],
  },
  {
    id: 'timer',
    name: 'Interval timer',
    summary: 'Tabata, EMOM and custom rounds',
    icon: Timer,
    group: 'time',
    aliases: ['interval-timer', 'intervals', 'tabata', 'emom'],
  },
  {
    id: 'stopwatch',
    name: 'Stopwatch',
    summary: 'With laps',
    icon: Watch,
    group: 'time',
    aliases: ['laps'],
  },
  {
    id: 'body-fat',
    name: 'Body fat',
    summary: 'An estimate from a tape measure',
    icon: Ruler,
    group: 'body',
    aliases: ['bodyfat', 'navy', 'tape'],
  },
  {
    id: 'energy',
    name: 'Energy and macros',
    summary: 'Daily energy and a macro split',
    icon: Flame,
    group: 'body',
    aliases: ['macros', 'tdee', 'bmr', 'calories'],
  },
  {
    id: 'converter',
    name: 'Unit converter',
    summary: 'Weight, length, energy and more',
    icon: ArrowLeftRight,
    group: 'utility',
    aliases: ['convert', 'units', 'unit-converter'],
  },
]

/** The tool an address segment names, by id or alias. */
export function findTool(segment: string | undefined): ToolDef | undefined {
  if (!segment) return undefined
  const key = segment.trim().toLowerCase()
  return TOOLS.find((tool) => tool.id === key || tool.aliases.includes(key))
}
