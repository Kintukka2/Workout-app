import { Bike, Footprints, HeartPulse, Mountain, MountainSnow, PersonStanding, Plus, Ship, Trash2, Trophy, Waves, Zap, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useCardioSessions, useSettings } from '@/data/hooks'
import { cardioRepo, type CardioInput } from '@/data/repos'
import { CARDIO_ACTIVITIES, CARDIO_ACTIVITY_LABELS, type CardioActivity, type CardioSession, type Day } from '@/data/types'
import { dayAt, endOfWeek, startOfWeek, toDay } from '@/domain/dates'
import { fromDisplayDistance, round, toDisplayDistance } from '@/domain/units'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip, ChipRow } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatDistance, formatDuration, formatRelativeDay } from '@/ui/format'
import { IconTile } from '@/ui/IconTile'
import { List, ListRow } from '@/ui/ListRow'
import { NumberPad } from '@/ui/NumberPad'
import { SectionHeader } from '@/ui/SectionHeader'
import { Sheet } from '@/ui/Sheet'
import { Skeleton } from '@/ui/Skeleton'
import { Stepper } from '@/ui/Stepper'
import { SwipeRow } from '@/ui/SwipeRow'
import { TextField } from '@/ui/TextField'
import { toast } from '@/ui/toast'
import { cardioTotals, formatPace } from '../lib/recovery'
import { DayField } from '@/ui/DayField'
import { FORM_ACTIONS, FORM_SCROLL, FORM_SHEET_BODY } from './ResultSheet'

const ACTIVITY_ICON: Record<CardioActivity, LucideIcon> = {
  run: Footprints,
  walk: PersonStanding,
  hike: Mountain,
  cycle: Bike,
  row: Ship,
  swim: Waves,
  elliptical: Zap,
  stairs: Zap,
  ski: MountainSnow,
  sport: Trophy,
  other: HeartPulse,
}

const PAGE = 5

/** The cardio log: this week's totals, the latest sessions, and a sheet to log or change one. */
export function CardioSection({ today }: { today: Day }) {
  const settings = useSettings()
  const sessions = useCardioSessions()
  const [shown, setShown] = useState(PAGE)
  const [sheet, setSheet] = useState<{ open: boolean; editing?: CardioSession }>({ open: false })
  const unit = settings.units.distance

  const week = sessions ? cardioTotals(sessions, startOfWeek(today, settings.weekStartsOn), endOfWeek(today, settings.weekStartsOn)) : undefined

  const remove = async (session: CardioSession) => {
    await cardioRepo.remove(session.id)
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = session
    toast.undo('Session deleted', () => void cardioRepo.add(rest))
  }

  return (
    <section aria-label="Cardio">
      <SectionHeader
        eyebrow="Cardio"
        trailing={
          sessions && sessions.length > 0 ? (
            <Button size="sm" leading={<Plus className="size-4" />} onClick={() => setSheet({ open: true })}>
              Log
            </Button>
          ) : undefined
        }
      />

      {sessions === undefined ? (
        <Skeleton className="h-40 rounded-lg" />
      ) : sessions.length === 0 ? (
        <Card padding="none">
          <EmptyState
            icon={<Footprints />}
            title="No cardio logged"
            body="Runs, rides, walks and the rest go here, with their time, distance and heart rate."
            action={
              <Button leading={<Plus className="size-5" />} onClick={() => setSheet({ open: true })}>
                Log a session
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {week ? (
            <p className="mb-3 text-sm text-fg-2">
              This week: <span className="text-fg">{formatCount(week.sessions, 'session')}</span>
              {week.sessions > 0 ? (
                <>
                  , <span className="text-fg">{formatDuration(week.durationSec)}</span>
                  {week.distanceM > 0 ? (
                    <>
                      , <span className="text-fg">{formatDistance(week.distanceM, unit)}</span>
                    </>
                  ) : null}
                </>
              ) : null}
            </p>
          ) : null}
          <List inset="leading">
            {sessions.slice(0, shown).map((session) => {
              const Icon = ACTIVITY_ICON[session.activity]
              const pace = formatPace(session, unit)
              return (
                <SwipeRow key={session.id} onDelete={() => void remove(session)}>
                  <ListRow
                    size="lg"
                    leading={
                      <IconTile>
                        <Icon />
                      </IconTile>
                    }
                    title={[CARDIO_ACTIVITY_LABELS[session.activity], session.distanceM ? formatDistance(session.distanceM, unit) : null].filter(Boolean).join(' · ')}
                    subtitle={[formatRelativeDay(session.day, today), formatDuration(session.durationSec), pace, session.avgHr ? `${session.avgHr} bpm` : null].filter(Boolean).join(' · ')}
                    onClick={() => setSheet({ open: true, editing: session })}
                  />
                </SwipeRow>
              )
            })}
          </List>
          {sessions.length > shown ? (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShown((n) => n + 20)}>
              Show more ({sessions.length - shown})
            </Button>
          ) : null}
        </>
      )}

      <CardioSheet
        open={sheet.open}
        editing={sheet.editing}
        today={today}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        onDelete={(session) => void remove(session)}
      />
    </section>
  )
}

interface CardioSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: CardioSession
  today: Day
  /** Offers "Delete session" while editing. */
  onDelete?: (session: CardioSession) => void
}

function CardioSheet({ open, onOpenChange, editing, today, onDelete }: CardioSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={editing ? 'Edit session' : 'Log cardio'} padded={false} bodyClassName={FORM_SHEET_BODY}>
      {open ? <CardioForm key={editing?.id ?? 'new'} editing={editing} today={today} onOpenChange={onOpenChange} onDelete={onDelete} /> : null}
    </Sheet>
  )
}

function CardioForm({ editing, today, onOpenChange, onDelete }: Omit<CardioSheetProps, 'open'>) {
  const settings = useSettings()
  const unit = settings.units.distance
  const [activity, setActivity] = useState<CardioActivity>(editing?.activity ?? 'run')
  const [minutes, setMinutes] = useState(editing ? Math.max(1, Math.round(editing.durationSec / 60)) : 30)
  const [distanceText, setDistanceText] = useState(editing?.distanceM ? String(round(toDisplayDistance(editing.distanceM, unit), 2)) : '')
  const [heartText, setHeartText] = useState(editing?.avgHr ? String(editing.avgHr) : '')
  const [day, setDay] = useState<Day>(editing?.day ?? today)
  const [pad, setPad] = useState(false)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  const distance = distanceText.trim() === '' ? undefined : Number(distanceText.replace(',', '.'))
  const heart = heartText.trim() === '' ? undefined : Number(heartText)
  const distanceError = distance !== undefined && !(distance > 0) ? 'Not a distance' : undefined
  const heartError = heart !== undefined && !(Number.isInteger(heart) && heart >= 30 && heart <= 240) ? 'Between 30 and 240' : undefined

  const save = async () => {
    setTried(true)
    if (distanceError || heartError) return
    setSaving(true)
    try {
      const fields = {
        activity,
        durationSec: minutes * 60,
        distanceM: distance === undefined ? undefined : Math.round(fromDisplayDistance(distance, unit)),
        avgHr: heart,
      }
      if (editing) {
        // The time of day is kept when only the day changes.
        const moved = day !== editing.day ? { day, startedAt: dayAt(day, new Date(editing.startedAt).getHours(), new Date(editing.startedAt).getMinutes()) } : {}
        await cardioRepo.update(editing.id, { ...fields, ...moved })
      } else {
        const input: CardioInput = { activity, durationSec: fields.durationSec }
        if (fields.distanceM !== undefined) input.distanceM = fields.distanceM
        if (fields.avgHr !== undefined) input.avgHr = fields.avgHr
        // Today: now. Another day: midday, so it lands on that day in any time zone.
        if (day !== toDay()) Object.assign(input, { day, startedAt: dayAt(day, 12) })
        await cardioRepo.add(input)
      }
      toast.success(editing ? 'Session updated' : `${CARDIO_ACTIVITY_LABELS[activity]} logged`)
      onOpenChange(false)
    } catch {
      toast.error('Could not save the session')
      setSaving(false)
    }
  }

  return (
    <>
      <div className={FORM_SCROLL}>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-fg-2">Type</span>
          <ChipRow role="radiogroup" aria-label="Type">
            {CARDIO_ACTIVITIES.map((id) => (
              <Chip key={id} selected={activity === id} onClick={() => setActivity(id)}>
                {CARDIO_ACTIVITY_LABELS[id]}
              </Chip>
            ))}
          </ChipRow>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-base font-medium text-fg">Duration</div>
            <div className="tick mt-0.5">Tap the number to type it</div>
          </div>
          <Stepper label="Duration" size="lg" unit="min" step={5} min={1} max={1440} value={minutes} onChange={setMinutes} onValuePress={() => setPad(true)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Distance"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Optional"
            trailing={unit}
            value={distanceText}
            onChange={setDistanceText}
            error={tried ? distanceError : undefined}
          />
          <TextField
            label="Average heart rate"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Optional"
            trailing="bpm"
            value={heartText}
            onChange={setHeartText}
            error={tried ? heartError : undefined}
          />
        </div>

        <DayField label="Day" value={day} onChange={setDay} nested weekStartsOn={settings.weekStartsOn} />

        {editing && onDelete ? (
          <Button
            variant="danger"
            size="sm"
            className="self-start"
            leading={<Trash2 className="size-4" />}
            onClick={() => {
              onOpenChange(false)
              onDelete(editing)
            }}
          >
            Delete session
          </Button>
        ) : null}
      </div>

      <div className={FORM_ACTIONS}>
        <Button variant="primary" block loading={saving} onClick={() => void save()}>
          {editing ? 'Save changes' : 'Log session'}
        </Button>
      </div>

      <NumberPad open={pad} onOpenChange={setPad} label="Duration" unit="min" decimals={0} step={5} min={1} max={1440} value={minutes} onChange={(value) => setMinutes(Math.max(1, value ?? 1))} />
    </>
  )
}
