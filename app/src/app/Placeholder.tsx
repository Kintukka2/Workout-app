/**
 * Stand-ins for screens that have not been built yet. Each feature folder
 * starts with placeholder screens made from these; the feature's owner
 * replaces the whole folder and this file is no longer imported.
 */
import { Construction } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { Card } from '@/ui/Card'
import { formatDate } from '@/ui/format'
import { List, ListRow } from '@/ui/ListRow'
import { Screen, TabScreen } from '@/ui/Screen'
import { SectionHeader } from '@/ui/SectionHeader'
import { StatusPill } from '@/ui/StatusPill'
import { useToday } from '@/ui/useToday'

export interface PlaceholderLink {
  to: string
  label: string
  note?: string
}

interface PlaceholderBodyProps {
  /** Folder under `src/features` that owns the route. */
  owner: string
  /** One sentence: what the finished screen is for. */
  summary: string
  /** Routes reachable from here, so the shell can be walked end to end. */
  links?: PlaceholderLink[]
  /** Value of the route's dynamic segment, when it has one. */
  param?: string
  children?: ReactNode
}

function PlaceholderBody({ owner, summary, links, param, children }: PlaceholderBodyProps) {
  const location = useLocation()
  return (
    <div className="stagger flex flex-col gap-6">
      <Card variant="flat" padding="lg">
        <div className="flex items-center justify-between gap-3">
          <StatusPill tone="amber" icon={<Construction />}>
            Placeholder
          </StatusPill>
          <span className="tick">features/{owner}</span>
        </div>
        <p className="mt-4 text-pretty text-md text-fg">{summary}</p>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-4">
          <dt className="tick">Route</dt>
          <dd className="truncate font-mono text-xs text-fg-2 select-text">{location.pathname}</dd>
          {param ? (
            <>
              <dt className="tick">Param</dt>
              <dd className="truncate font-mono text-xs text-fg-2 select-text">{param}</dd>
            </>
          ) : null}
        </dl>
      </Card>

      {children}

      {links?.length ? (
        <section>
          <SectionHeader eyebrow="Routes from here" />
          <List>
            {links.map((link) => (
              <ListRow key={link.to} to={link.to} title={link.label} subtitle={link.note ?? link.to} />
            ))}
          </List>
        </section>
      ) : null}
    </div>
  )
}

export interface PlaceholderTabProps extends PlaceholderBodyProps {
  title: string
  /** Header actions, for example the Settings button on Today. */
  actions?: ReactNode
}

/** Placeholder for one of the five tab roots. */
export function PlaceholderTab({ title, actions, ...body }: PlaceholderTabProps) {
  const today = useToday()
  return (
    <TabScreen title={title} eyebrow={formatDate(today, 'weekday')} actions={actions}>
      <PlaceholderBody {...body} />
    </TabScreen>
  )
}

export interface PlaceholderScreenProps extends PlaceholderBodyProps {
  title: string
  /** Fallback destination for Back when the screen is opened directly. */
  back?: string
}

/** Placeholder for a pushed screen. */
export function PlaceholderScreen({ title, back, ...body }: PlaceholderScreenProps) {
  return (
    <Screen title={title} back={back ?? true}>
      <PlaceholderBody {...body} />
    </Screen>
  )
}
