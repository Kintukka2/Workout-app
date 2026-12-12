import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useCheckin, useCheckins, useMuscleRecovery, useReadiness } from '@/data/hooks'
import { addDays } from '@/domain/dates'
import { formatDate } from '@/ui/format'
import { Screen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { Skeleton, SkeletonGroup } from '@/ui/Skeleton'
import { useToday } from '@/ui/useToday'
import { CardioSection } from './components/CardioSection'
import { CheckinSheet } from './components/CheckinSheet'
import { FreshnessCard, FreshnessLegend } from './components/FreshnessCard'
import { ReadinessCard } from './components/ReadinessCard'
import { TrendCards } from './components/TrendCards'

/** `/body/recovery`: the daily check-in, readiness, two weeks of trends, muscle freshness and the cardio log. */
export function Component() {
  const today = useToday()
  const checkin = useCheckin(today)
  const readiness = useReadiness(today)
  // Two fourteen-day windows and the thirty days the baselines look back over.
  const checkins = useCheckins({ from: addDays(today, -44), to: today })
  const recovery = useMuscleRecovery()
  // `/body/recovery?checkin` opens straight into the check-in, for links from other screens.
  const [params] = useSearchParams()
  const [checkingIn, setCheckingIn] = useState(() => params.has('checkin'))

  return (
    <Screen title="Recovery" eyebrow={formatDate(today, 'weekday')} back="/body">
      <div className="stagger flex flex-col gap-6">
        {checkin === undefined || readiness === undefined ? (
          <SkeletonGroup label="Loading readiness">
            <Skeleton className="h-96 rounded-xl" />
          </SkeletonGroup>
        ) : (
          <ReadinessCard readiness={readiness} checkin={checkin} onCheckin={() => setCheckingIn(true)} />
        )}

        <section aria-label="Trends over 14 days">
          <SectionHeader eyebrow="Trends · 14 days" />
          {checkins === undefined ? <Skeleton className="h-56 rounded-lg" /> : <TrendCards checkins={checkins} today={today} />}
        </section>

        <section aria-label="Muscle freshness">
          <SectionHeader eyebrow="Muscle freshness" trailing={<FreshnessLegend />} />
          {recovery === undefined ? <Skeleton className="h-96 rounded-lg" /> : <FreshnessCard recovery={recovery} />}
        </section>

        <CardioSection today={today} />
      </div>

      <CheckinSheet open={checkingIn} onOpenChange={setCheckingIn} day={today} />
    </Screen>
  )
}
