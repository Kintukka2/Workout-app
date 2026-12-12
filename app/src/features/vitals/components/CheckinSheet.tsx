import { X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useCheckin, useCheckins, useWorkouts } from '@/data/hooks'
import { checkinsRepo, type CheckinPatch } from '@/data/repos'
import { CHECKIN_RATING_LABELS, type CheckinRatingField, type DailyCheckin, type Day, type Rating } from '@/data/types'
import { addDays } from '@/domain/dates'
import { computeReadiness, READINESS_LEVEL_LABELS } from '@/domain/readiness'
import { dailyLoad } from '@/domain/volume'
import { Button } from '@/ui/Button'
import { formatDate, formatNumber } from '@/ui/format'
import { IconButton } from '@/ui/IconButton'
import { Num } from '@/ui/Num'
import { NumberPad } from '@/ui/NumberPad'
import { Sheet } from '@/ui/Sheet'
import { Slider } from '@/ui/Slider'
import { Stepper } from '@/ui/Stepper'
import { toast } from '@/ui/toast'
import type { Tone } from '@/ui/tone'
import { formatSleep, lastReading, startingDraft, type CheckinDraft } from '../lib/recovery'
import { FORM_ACTIONS, FORM_SHEET_BODY } from './ResultSheet'

export interface CheckinSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Day being checked in. */
  day: Day
}

/**
 * The daily check-in: sleep, five ratings and three optional readings, on
 * steppers and sliders that start where a usual day sits. The readiness score
 * follows along as the controls move, so the effect of each answer is seen
 * before it is saved.
 */
export function CheckinSheet({ open, onOpenChange, day }: CheckinSheetProps) {
  const stored = useCheckin(day)
  const history = useCheckins({ from: addDays(day, -30), to: day })
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Check-in" description={formatDate(day, 'weekday')} padded={false} bodyClassName={FORM_SHEET_BODY}>
      {/* Mounted once the day's entry is known, so the form starts from it. */}
      {open && stored !== undefined && history !== undefined ? <CheckinForm key={day} day={day} stored={stored} history={history} onOpenChange={onOpenChange} /> : <div className="h-96" />}
    </Sheet>
  )
}

const READING = {
  restingHr: { label: 'Resting heart rate', unit: 'bpm', step: 1, max: 140 },
  hrvMs: { label: 'HRV', unit: 'ms', step: 1, max: 250 },
  steps: { label: 'Steps', unit: 'steps', step: 500, max: 100000 },
} as const

const RATING_TONE: Record<CheckinRatingField, Tone> = {
  sleepQuality: 'violet',
  energy: 'amber',
  soreness: 'neutral',
  stress: 'neutral',
  mood: 'neutral',
}

function CheckinForm({ day, stored, history, onOpenChange }: { day: Day; stored: DailyCheckin | null; history: DailyCheckin[]; onOpenChange: (open: boolean) => void }) {
  const earlier = useMemo(() => history.filter((c) => c.day < day), [history, day])
  const workouts = useWorkouts({ from: addDays(day, -30), to: addDays(day, -1) })
  const [draft, setDraft] = useState<CheckinDraft>(() => startingDraft(stored, earlier))
  const [saving, setSaving] = useState(false)
  // Which optional reading the keypad is open for.
  const [typing, setTyping] = useState<'restingHr' | 'hrvMs' | 'steps' | null>(null)
  const set = (patch: Partial<CheckinDraft>) => setDraft((current) => ({ ...current, ...patch }))

  // The score this check-in would give, with the same history and training load the app uses.
  const preview = useMemo(() => {
    const checkin: DailyCheckin = { day, createdAt: 0, updatedAt: 0, ...draft }
    return computeReadiness({ day, checkin, history: earlier, ...(workouts ? { load: dailyLoad(workouts) } : {}) })
  }, [day, draft, earlier, workouts])

  const save = async () => {
    setSaving(true)
    try {
      // Optional readings that were removed are cleared, not kept from an earlier save.
      const patch: CheckinPatch = { ...draft, restingHr: draft.restingHr, hrvMs: draft.hrvMs, steps: draft.steps }
      await checkinsRepo.save(patch, day)
      toast.success(stored ? 'Check-in updated' : 'Checked in', preview ? { description: `Readiness ${preview.score} · ${READINESS_LEVEL_LABELS[preview.level].name}` } : undefined)
      onOpenChange(false)
    } catch {
      toast.error('Could not save the check-in')
      setSaving(false)
    }
  }

  const rating = (field: CheckinRatingField) => {
    const labels = CHECKIN_RATING_LABELS[field]
    return (
      <div key={field}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-base font-medium text-fg">{labels.name}</span>
          <span className="font-mono text-label font-medium text-fg-2 tabular-nums">
            <span className="text-fg">{draft[field]}</span> / 5
          </span>
        </div>
        <Slider
          label={labels.name}
          min={1}
          max={5}
          step={1}
          ticks={4}
          tone={RATING_TONE[field]}
          value={draft[field]}
          onChange={(value) => set({ [field]: value as Rating })}
          formatValue={(value) => `${value} of 5`}
        />
        <div className="mt-1 flex justify-between">
          <span className="tick">{labels.low}</span>
          <span className="tick">{labels.high}</span>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-5 px-gutter pb-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-base font-medium text-fg">Sleep</div>
            <div className="tick mt-0.5">Hours last night</div>
          </div>
          <Stepper label="Hours slept" size="lg" step={0.25} min={0} max={16} value={draft.sleepHours} onChange={(sleepHours) => set({ sleepHours })} format={formatSleep} />
        </div>

        {rating('sleepQuality')}
        {rating('energy')}
        {rating('soreness')}
        {rating('stress')}
        {rating('mood')}

        <div className="border-t border-line pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="eyebrow">Optional readings</span>
            <span className="tick">Tap a number to type it</span>
          </div>
          <div className="mt-2 flex flex-col">
            <Optional
              name="Resting heart rate"
              value={draft.restingHr}
              onAdd={() => set({ restingHr: lastReading(earlier, 'restingHr') ?? 56 })}
              onClear={() => set({ restingHr: undefined })}
            >
              <Stepper label="Resting heart rate" unit="bpm" min={25} max={140} value={draft.restingHr ?? 0} onChange={(restingHr) => set({ restingHr })} onValuePress={() => setTyping('restingHr')} />
            </Optional>
            <Optional name="HRV" value={draft.hrvMs} onAdd={() => set({ hrvMs: lastReading(earlier, 'hrvMs') ?? 55 })} onClear={() => set({ hrvMs: undefined })}>
              <Stepper label="HRV" unit="ms" min={5} max={250} value={draft.hrvMs ?? 0} onChange={(hrvMs) => set({ hrvMs })} onValuePress={() => setTyping('hrvMs')} />
            </Optional>
            <Optional name="Steps" value={draft.steps} onAdd={() => set({ steps: Math.round((lastReading(earlier, 'steps') ?? 8000) / 500) * 500 })} onClear={() => set({ steps: undefined })}>
              <Stepper label="Steps" step={500} min={0} max={100000} value={draft.steps ?? 0} onChange={(steps) => set({ steps })} format={(value) => formatNumber(value)} onValuePress={() => setTyping('steps')} />
            </Optional>
          </div>
        </div>
      </div>

      <div className={FORM_ACTIONS}>
        <div className="flex min-w-24 flex-col justify-center" aria-live="polite">
          <span className="tick">Readiness</span>
          <span className="flex items-baseline gap-1.5">
            <Num value={preview?.score} className="display text-2xl leading-none text-fg" />
            {preview ? <span className="tick">{READINESS_LEVEL_LABELS[preview.level].name}</span> : null}
          </span>
        </div>
        <Button variant="primary" className="flex-1" loading={saving} onClick={() => void save()}>
          {stored ? 'Save changes' : 'Save check-in'}
        </Button>
      </div>

      <NumberPad
        open={typing !== null}
        onOpenChange={(open) => !open && setTyping(null)}
        label={typing ? READING[typing].label : 'Reading'}
        unit={typing ? READING[typing].unit : undefined}
        decimals={0}
        step={typing ? READING[typing].step : 1}
        min={0}
        max={typing ? READING[typing].max : 99999}
        value={typing ? (draft[typing] ?? null) : null}
        onChange={(value) => {
          // An emptied keypad keeps the last number rather than a reading of nothing.
          if (typing && value !== null) set({ [typing]: value })
        }}
      />
    </>
  )
}

/** A reading that is only logged when the owner has it: "Add" until then, a stepper after. */
function Optional({ name, value, onAdd, onClear, children }: { name: string; value: number | undefined; onAdd: () => void; onClear: () => void; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-2">
      <span className="min-w-0 truncate text-base font-medium text-fg">{name}</span>
      {value === undefined ? (
        <Button size="sm" onClick={onAdd} aria-label={`Add ${name.toLowerCase()}`}>
          Add
        </Button>
      ) : (
        <span className="flex shrink-0 items-center gap-1">
          {children}
          <IconButton label={`Remove ${name.toLowerCase()}`} size="sm" onClick={onClear} className="text-fg-2">
            <X />
          </IconButton>
        </span>
      )}
    </div>
  )
}
