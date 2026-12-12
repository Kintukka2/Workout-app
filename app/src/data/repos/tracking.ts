import { toDay } from '@/domain/dates'
import { db } from '../db'
import { newId } from '../id'
import type { CardioSession, DailyCheckin, Day, DayRange, Goal } from '../types'
import { inDayRange, RecordNotFoundError } from './util'

export type CheckinPatch = Partial<Omit<DailyCheckin, 'day' | 'createdAt' | 'updatedAt'>>

/** Daily check-ins: one per day, keyed by day. */
export const checkinsRepo = {
  get(day: Day): Promise<DailyCheckin | undefined> {
    return db.checkins.get(day)
  },

  /** Check-ins in a day range, oldest first. */
  list(range: DayRange = {}): Promise<DailyCheckin[]> {
    return inDayRange(db.checkins, range).toArray()
  },

  /**
   * Create or update the check-in of a day (default today). Fields in the
   * patch are merged into what is there; a field set to `undefined` is
   * cleared.
   */
  async save(patch: CheckinPatch, day: Day = toDay()): Promise<DailyCheckin> {
    return db.transaction('rw', db.checkins, async () => {
      const now = Date.now()
      const current = await db.checkins.get(day)
      const next = { ...current, ...patch, day, createdAt: current?.createdAt ?? now, updatedAt: now } as DailyCheckin
      for (const key of Object.keys(next) as (keyof DailyCheckin)[]) if (next[key] === undefined) delete next[key]
      await db.checkins.put(next)
      return next
    })
  },

  async remove(day: Day): Promise<void> {
    await db.checkins.delete(day)
  },
}

export type CardioInput = Pick<CardioSession, 'activity' | 'durationSec'> &
  Partial<Omit<CardioSession, 'id' | 'activity' | 'durationSec' | 'createdAt' | 'updatedAt'>>

/** Cardio sessions logged on their own. */
export const cardioRepo = {
  get(id: string): Promise<CardioSession | undefined> {
    return db.cardioSessions.get(id)
  },

  /** Sessions in a day range, newest first. */
  async list(range: DayRange = {}): Promise<CardioSession[]> {
    return (await inDayRange(db.cardioSessions, range).sortBy('startedAt')).reverse()
  },

  /** Add a session. `startedAt` defaults to now and `day` to its day. */
  async add(input: CardioInput): Promise<CardioSession> {
    const now = Date.now()
    const startedAt = input.startedAt ?? now
    const session: CardioSession = {
      ...input,
      id: newId(),
      startedAt,
      day: input.day ?? toDay(startedAt),
      createdAt: now,
      updatedAt: now,
    }
    await db.cardioSessions.put(session)
    return session
  },

  async update(id: string, patch: Partial<Omit<CardioSession, 'id' | 'createdAt'>>): Promise<CardioSession> {
    return db.transaction('rw', db.cardioSessions, async () => {
      const current = await db.cardioSessions.get(id)
      if (!current) throw new RecordNotFoundError('Cardio session', id)
      const next: CardioSession = { ...current, ...patch, id, updatedAt: Date.now() }
      if (patch.startedAt !== undefined && patch.day === undefined) next.day = toDay(patch.startedAt)
      await db.cardioSessions.put(next)
      return next
    })
  },

  async remove(id: string): Promise<void> {
    await db.cardioSessions.delete(id)
  },
}

export type GoalInput = Pick<Goal, 'kind' | 'title' | 'targetValue'> &
  Partial<Omit<Goal, 'id' | 'kind' | 'title' | 'targetValue' | 'createdAt' | 'updatedAt'>>

/** Goals. */
export const goalsRepo = {
  get(id: string): Promise<Goal | undefined> {
    return db.goals.get(id)
  },

  /** Goals, newest first. Archived goals are left out unless asked for. */
  async list(options: { includeArchived?: boolean } = {}): Promise<Goal[]> {
    const rows = await db.goals.toArray()
    return rows.filter((g) => options.includeArchived || !g.archived).sort((a, b) => b.createdAt - a.createdAt)
  },

  /** Create a goal. `startDay` defaults to today. */
  async create(input: GoalInput): Promise<Goal> {
    const now = Date.now()
    const goal: Goal = { ...input, id: newId(), startDay: input.startDay ?? toDay(now), createdAt: now, updatedAt: now }
    await db.goals.put(goal)
    return goal
  },

  async update(id: string, patch: Partial<Omit<Goal, 'id' | 'createdAt'>>): Promise<Goal> {
    return db.transaction('rw', db.goals, async () => {
      const current = await db.goals.get(id)
      if (!current) throw new RecordNotFoundError('Goal', id)
      const next: Goal = { ...current, ...patch, id, updatedAt: Date.now() }
      await db.goals.put(next)
      return next
    })
  },

  /** Mark a goal as achieved now, or clear the mark. */
  async setAchieved(id: string, achieved: boolean): Promise<void> {
    await db.transaction('rw', db.goals, async () => {
      const current = await db.goals.get(id)
      if (!current) return
      const { achievedAt: _achievedAt, ...rest } = current
      await db.goals.put(achieved ? { ...rest, achievedAt: Date.now(), updatedAt: Date.now() } : { ...rest, updatedAt: Date.now() })
    })
  },

  async remove(id: string): Promise<void> {
    await db.goals.delete(id)
  },
}
