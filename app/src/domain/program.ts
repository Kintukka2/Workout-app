/**
 * Program position maths: where the next session is, and how far along a run
 * of the program is.
 */
import type { ActiveProgram, Program } from '@/data/types'

/**
 * A program's name as it is shown. Sets by reps written with the letter x
 * (`5 x 5 Strength`, `5x5`) are set with the multiplication sign:
 * `5 × 5 Strength`. Stored names are left as they are, so use this wherever a
 * program or template name is put on screen.
 */
export function programTitle(name: string): string {
  return name.replace(/(\d)\s*[xX×]\s*(?=\d)/g, '$1 × ')
}

export interface ProgramPosition {
  weekIndex: number
  dayIndex: number
}

/** Number of training sessions in one run of the program. */
export function programSessionCount(program: Pick<Program, 'weeks'>): number {
  return program.weeks.reduce((sum, week) => sum + week.days.length, 0)
}

/** True when the position names an existing day of the program. */
export function isValidPosition(program: Pick<Program, 'weeks'>, position: ProgramPosition): boolean {
  const week = program.weeks[position.weekIndex]
  return week !== undefined && position.dayIndex >= 0 && position.dayIndex < week.days.length
}

/**
 * The position after `position`: the next day, or the first day of the next
 * week that has any days. `wrapped` is true when the end of the program was
 * passed and the position is back at the start.
 */
export function nextPosition(
  program: Pick<Program, 'weeks'>,
  position: ProgramPosition,
): ProgramPosition & { wrapped: boolean } {
  const weeks = program.weeks
  if (weeks.length === 0 || programSessionCount(program) === 0) return { weekIndex: 0, dayIndex: 0, wrapped: false }
  let { weekIndex, dayIndex } = position
  let wrapped = false
  dayIndex += 1
  // Step over the end of the week and any weeks without days.
  for (let guard = 0; guard <= weeks.length; guard++) {
    const week = weeks[weekIndex]
    if (week !== undefined && dayIndex < week.days.length) break
    weekIndex += 1
    dayIndex = 0
    if (weekIndex >= weeks.length) {
      weekIndex = 0
      wrapped = true
    }
  }
  return { weekIndex, dayIndex, wrapped }
}

/** Sessions that come before a position in one run of the program. */
export function sessionsBefore(program: Pick<Program, 'weeks'>, position: ProgramPosition): number {
  let count = 0
  for (let w = 0; w < Math.min(position.weekIndex, program.weeks.length); w++) {
    count += (program.weeks[w] as Program['weeks'][number]).days.length
  }
  return count + Math.max(0, position.dayIndex)
}

export interface ProgramProgress {
  /** Sessions done in the current run. */
  done: number
  total: number
  /** 0-1. */
  fraction: number
  /** 1-based week number of the next session, and how many weeks there are. */
  week: number
  weeks: number
}

/** How far the active run has got, judged by the position of the next session. */
export function programProgress(
  program: Pick<Program, 'weeks'>,
  active: Pick<ActiveProgram, 'weekIndex' | 'dayIndex'>,
): ProgramProgress {
  const total = programSessionCount(program)
  const done = Math.min(total, sessionsBefore(program, active))
  return {
    done,
    total,
    fraction: total > 0 ? done / total : 0,
    week: Math.min(program.weeks.length, active.weekIndex + 1),
    weeks: program.weeks.length,
  }
}
