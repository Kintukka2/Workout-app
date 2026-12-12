/** Pieces shared by the steps of the import flow. */
import { TriangleAlert } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { cn } from '@/ui/cn'
import { formatNumber } from '@/ui/format'
import { Screen } from '@/ui/Screen'
import { StatusPill } from '@/ui/StatusPill'
import { IMPORT_SOURCE_LABELS, type ImportFileKind } from '../importModel'

/** Header of every step: the same title and way back throughout the flow. */
export interface ImportFrame {
  title: string
  eyebrow: string
  /** Where Back goes when there is no history: the Data screen. */
  back: string
}

/** Keep the user on the screen while something is being written. */
export function useBlockLeaving(active: boolean): void {
  const blocker = useBlocker(active)
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])
}

/** A little longer than the work itself when that was instant, so the step is seen rather than flashed. */
export async function atLeast<T>(ms: number, work: Promise<T>): Promise<T> {
  const [result] = await Promise.all([work, new Promise((resolve) => window.setTimeout(resolve, ms))])
  return result
}

/** Which file is being imported: its kind and its name. */
export function FileLine({ kind, fileName, className }: { kind: ImportFileKind; fileName: string; className?: string }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <StatusPill dot={false}>{IMPORT_SOURCE_LABELS[kind]}</StatusPill>
      <span className="min-w-0 truncate font-mono text-xs text-fg-2">{fileName}</span>
    </div>
  )
}

/** A row of small figures under a hero number. */
export function Figures({ items, className }: { items: { label: string; value: number | string }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-3', className)} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="tick truncate">{item.label}</dt>
          <dd className="display mt-1 truncate text-2xl leading-7 text-fg">{typeof item.value === 'number' ? formatNumber(item.value) : item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Things the file reader wants the user to know: skipped rows, unreadable dates. */
export function Notes({ title = 'Notes from the file', notes }: { title?: string; notes: readonly string[] }) {
  if (notes.length === 0) return null
  return (
    <section>
      <h2 className="eyebrow mb-2.5 px-1">{title}</h2>
      <ul className="hl flex flex-col gap-2.5 rounded-lg border border-line bg-surface-1 p-4">
        {notes.map((note) => (
          <li key={note} className="flex gap-2.5 text-pretty text-sm text-fg-2">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-amber" />
            <span className="min-w-0 break-words">{note}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export interface WorkingScreenProps {
  frame: ImportFrame
  /** What is being written, as a figure: 214. */
  count: number
  /** And its noun: "sessions". */
  noun: string
  /** One line on what is happening. */
  detail: string
}

/**
 * The step in between: the write is under way. It cannot be left (see
 * `useBlockLeaving`), and it says so.
 */
export function WorkingScreen({ frame, count, noun, detail }: WorkingScreenProps) {
  return (
    <Screen title={frame.title} eyebrow={frame.eyebrow} back={false}>
      <div className="flex min-h-[70dvh] flex-col items-center justify-center text-center" role="status" aria-live="polite">
        <div className="relative grid size-44 place-items-center">
          <svg viewBox="0 0 176 176" className="absolute inset-0 size-full" fill="none" aria-hidden>
            <circle cx="88" cy="88" r="80" stroke="var(--color-line-strong)" strokeWidth="1" />
            <circle cx="88" cy="88" r="86" stroke="var(--color-fg-3)" strokeWidth="1" strokeDasharray="1 6" strokeLinecap="round" />
            <g className="origin-center animate-spin [animation-duration:1.4s]">
              <path d="M88 8a80 80 0 0 1 80 80" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          </svg>
          <div className="relative">
            <div className="display text-5xl leading-none">{formatNumber(count)}</div>
            <div className="eyebrow mt-2">{noun}</div>
          </div>
        </div>
        <p className="mt-8 text-md font-medium text-fg">{detail}</p>
        <p className="mt-1.5 text-sm text-fg-2">Keep SOMA open until this finishes.</p>
      </div>
    </Screen>
  )
}

/** Hero of a summary: a ticked ring, the figure and what it counts. */
export function DoneHero({ count, noun, caption, children }: { count: number; noun: string; caption?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center pt-4 text-center">
      <div className="relative grid size-20 place-items-center">
        <svg viewBox="0 0 80 80" className="absolute inset-0 size-full" fill="none" aria-hidden>
          <circle cx="40" cy="40" r="38" stroke="var(--color-accent)" strokeOpacity="0.35" strokeWidth="1.5" />
          <path
            d="M26 41l10 10 19-21"
            pathLength={1}
            strokeDasharray={1}
            stroke="var(--color-accent)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-draw [animation-delay:120ms] [animation-duration:420ms]"
          />
        </svg>
      </div>
      <div className="display mt-5 text-5xl leading-none" data-testid="done-count">
        {formatNumber(count)}
      </div>
      <div className="eyebrow mt-2">{noun}</div>
      {caption ? <p className="mt-3 max-w-[32ch] text-pretty text-sm text-fg-2">{caption}</p> : null}
      {children}
    </div>
  )
}
