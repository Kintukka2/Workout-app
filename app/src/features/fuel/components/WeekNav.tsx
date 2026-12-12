import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useState } from 'react'
import type { Day } from '@/data/types'
import { addDays, startOfWeek } from '@/domain/dates'
import { WeekStrip, type DayMarks } from '@/ui/Calendar'
import { haptics } from '@/ui/haptics'
import { duration, ease, usePrefersReducedMotion } from '@/ui/motion'

export interface WeekNavProps {
  day: Day
  today: Day
  onChange: (day: Day) => void
  weekStartsOn: 0 | 1
  marks?: DayMarks
}

/** How far the strip has to be dragged, or how fast flicked, to turn the week. */
const SWIPE_DISTANCE = 56
const SWIPE_VELOCITY = 420

/**
 * The week of the selected day. Tap a day to select it; swipe the strip
 * sideways to move a week back or forward, landing on the same weekday.
 */
export function WeekNav({ day, today, onChange, weekStartsOn, marks }: WeekNavProps) {
  // The system setting or the app's own switch: motion's hook only knows the first.
  const reduced = usePrefersReducedMotion()
  const week = startOfWeek(day, weekStartsOn)
  // Which way the last change travelled, so the new week arrives from that side.
  const [last, setLast] = useState({ week, direction: 0 })
  const direction = last.week === week ? last.direction : week > last.week ? 1 : -1
  if (last.week !== week) setLast({ week, direction })

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const forward = info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY
    const back = info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY
    if (forward === back) return
    haptics.select()
    onChange(addDays(day, forward ? 7 : -7))
  }

  return (
    <div className="overflow-hidden" data-fuel="week">
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <motion.div
          key={week}
          custom={direction}
          variants={{
            enter: (dir: number) => ({ opacity: 0, x: reduced ? 0 : dir * 36 }),
            centre: { opacity: 1, x: 0, transition: { duration: duration.slow, ease: ease.emph } },
            exit: (dir: number) => ({ opacity: 0, x: reduced ? 0 : dir * -24, transition: { duration: duration.quick, ease: ease.in } }),
          }}
          initial="enter"
          animate="centre"
          exit="exit"
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          dragMomentum={false}
          onDragEnd={onDragEnd}
          style={{ touchAction: 'pan-y' }}
        >
          <WeekStrip value={day} onChange={onChange} week={week} weekStartsOn={weekStartsOn} marks={marks} today={today} />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
