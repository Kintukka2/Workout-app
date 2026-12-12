import { ChevronDown, ExternalLink, HardDrive, ServerOff, UserRoundX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card } from '@/ui/Card'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { Wordmark } from '@/ui/Logo'
import { Screen } from '@/ui/Screen'
import { formatDate } from '@/ui/format'
import { APP_BUILD_DAY, APP_VERSION, appPlatform } from '../about/appInfo'
import { EXERCISE_CREDITS, LIBRARIES, licenceSummary, REPDB_CREDIT, TYPE_CREDITS, type Credit } from '../about/credits'
import { Group, Groups } from '../components/Group'

const PRIVACY_POINTS: { icon: ReactNode; title: string; body: string }[] = [
  {
    icon: <HardDrive />,
    title: 'Stored on this device',
    body: 'Workouts, scans, lab results and photos are kept in this browser’s own database.',
  },
  {
    icon: <ServerOff />,
    title: 'No server, no analytics',
    body: 'Nothing is uploaded or measured. The app works without a connection.',
  },
  {
    icon: <UserRoundX />,
    title: 'No account',
    body: 'A backup file is the only copy outside this device, and you decide where it goes.',
  },
]

/** `/settings/about`: version, privacy, credits and licences. */
export function Component() {
  return (
    <Screen title="About" eyebrow="Settings" back="/settings">
      <Groups>
        <Card variant="hero" padding="lg">
          <Wordmark className="text-3xl" />
          <p className="mt-3 max-w-[32ch] text-pretty text-sm text-fg-2">Training, body and health in one place, for one person.</p>
          <dl className="mt-5 flex gap-8 border-t border-line pt-4">
            <div>
              <dt className="tick">Version</dt>
              <dd className="display mt-1 text-2xl leading-7" data-testid="app-version">
                {APP_VERSION}
              </dd>
            </div>
            <div>
              <dt className="tick">Build</dt>
              <dd className="display mt-1 text-2xl leading-7" data-testid="app-build">
                {APP_BUILD_DAY ? formatDate(APP_BUILD_DAY, 'medium') : 'Development'}
              </dd>
            </div>
          </dl>
          <p className="tick mt-3" data-testid="app-platform">
            {appPlatform()}
          </p>
        </Card>

        <section aria-labelledby="about-privacy">
          <h2 id="about-privacy" className="eyebrow mb-2.5 px-1">
            Your data
          </h2>
          <Card padding="none">
            <p className="px-4 pt-4 text-pretty text-base font-medium text-fg">All data stays on this device.</p>
            <ul className="mt-1 flex flex-col">
              {PRIVACY_POINTS.map((point) => (
                <li key={point.title} className="flex gap-3 px-4 py-3">
                  <span aria-hidden className="mt-0.5 shrink-0 text-fg-2 [&_svg]:size-[18px]">
                    {point.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-fg">{point.title}</span>
                    <span className="mt-0.5 block text-pretty text-sm text-fg-2">{point.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>

        <section aria-labelledby="about-exercises">
          <h2 id="about-exercises" className="eyebrow mb-2.5 px-1">
            Exercise library
          </h2>
          <Card padding="none">
            <a
              href="https://repdb.co"
              target="_blank"
              rel="noreferrer"
              onClick={() => haptics.tap()}
              className="flex items-center gap-3 border-b border-line px-4 py-4 transition-colors duration-(--dur-base) ease-out active:bg-white/5"
            >
              <span className="min-w-0 flex-1 text-md font-semibold text-fg" data-testid="repdb-credit">
                {REPDB_CREDIT}
              </span>
              <ExternalLink aria-hidden className="size-4 shrink-0 text-fg-2" />
            </a>
            <CreditList credits={EXERCISE_CREDITS} />
          </Card>
        </section>

        <section aria-labelledby="about-type">
          <h2 id="about-type" className="eyebrow mb-2.5 px-1">
            Type and icons
          </h2>
          <Card padding="none">
            <CreditList credits={TYPE_CREDITS} compact />
          </Card>
        </section>

        <Licences />

        <p className="px-1 text-pretty text-xs leading-[1.5] text-fg-2">
          Estimates in SOMA (strength levels, energy needs, body-fat formulas, recovery times and optimal ranges) are rough guides for training, not
          medical advice.
        </p>
      </Groups>
    </Screen>
  )
}

function CreditList({ credits, compact }: { credits: readonly Credit[]; compact?: boolean }) {
  return (
    <ul className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
      {credits.map((credit) => (
        <li key={credit.name} className="px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            {credit.url ? (
              <a
                href={credit.url}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 truncate text-base font-medium text-fg underline decoration-white/25 underline-offset-4"
              >
                {credit.name}
              </a>
            ) : (
              <span className="min-w-0 truncate text-base font-medium text-fg">{credit.name}</span>
            )}
            <span className="unit shrink-0 text-right">{credit.licence}</span>
          </div>
          <p className="mt-0.5 text-sm text-fg-2">{credit.role}</p>
          {credit.note && !compact ? <p className="mt-1.5 text-pretty text-xs leading-[1.5] text-fg-2">{credit.note}</p> : null}
        </li>
      ))}
    </ul>
  )
}

/** The open-source packages, folded to a summary until asked for. */
function Licences() {
  const [open, setOpen] = useState(false)
  const summary = licenceSummary()
    .map((row) => `${row.count} ${row.licence}`)
    .join(' · ')
  return (
    <Group eyebrow="Open-source licences" footnote="Each package is used under the licence its authors publish it with. The full texts ship with the packages.">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="about-licences"
        onClick={() => {
          haptics.tap()
          setOpen((value) => !value)
        }}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-(--dur-base) ease-out active:bg-white/5"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium text-fg">{LIBRARIES.length} libraries</span>
          <span className="mt-0.5 block truncate text-sm text-fg-2">{summary}</span>
        </span>
        <ChevronDown aria-hidden className={cn('size-[18px] shrink-0 text-fg-3 transition-transform duration-(--dur-base) ease-out', open && 'rotate-180')} />
      </button>
      {open ? (
        <ul id="about-licences" className="animate-fade-in px-4 py-1">
          {LIBRARIES.map((library) => (
            <li key={library.pkg} className="flex items-baseline gap-3 border-b border-line py-2.5 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{library.name}</span>
                <span className="block truncate text-xs text-fg-2">{library.use}</span>
              </span>
              <span className="unit shrink-0">{library.licence}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Group>
  )
}
