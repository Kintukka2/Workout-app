import { CloudOff, Globe, PackagePlus, RotateCcw, Search, Zap } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { formatCount, formatRelativeDay } from '@/ui/format'
import { haptics } from '@/ui/haptics'
import { listSeparators } from '@/ui/ListRow'
import { SkeletonGroup, SkeletonRow } from '@/ui/Skeleton'
import { cn } from '@/ui/cn'
import { reportFailure } from '../lib/entries'
import { searchOnline, type OnlineSearch as OnlineResult } from '../lib/lookup'
import { describeOffError, OffError, type OffErrorKind, type OffProduct } from '../lib/off'

export interface OnlineSearchProps {
  /** What to search for. Changing it returns the section to its resting state. */
  query: string
  /** Draws one result as a row. */
  renderProduct: (product: OffProduct) => ReactNode
  /** Make the food by hand instead. */
  onCreate: () => void
  /** Nothing on the device matches the query: the offer to search online becomes the screen's empty state. */
  emptyLocal?: boolean
  /** Log energy and macros without a food. Offered next to "New food" when nothing matches. */
  onQuickAdd?: () => void
  /** Barcodes of foods already on the device: those products are listed above, not again here. */
  savedBarcodes?: ReadonlySet<string>
}

type State =
  | { status: 'idle' }
  | { status: 'loading'; slow: boolean }
  | { status: 'done'; result: OnlineResult }
  | { status: 'error'; kind: OffErrorKind }

/** After this long without an answer, say that it is still working. */
const SLOW_AFTER_MS = 3500

/**
 * Open Food Facts for a name. Nothing is requested until the owner taps the
 * button, and the request carries the search text only. Slow, empty, failed
 * and offline answers each say what happened and what to do next.
 */
export function OnlineSearch({ query, renderProduct, onCreate, emptyLocal, onQuickAdd, savedBarcodes }: OnlineSearchProps) {
  const [run, setRun] = useState<{ query: string; state: State }>({ query, state: { status: 'idle' } })
  const state: State = run.query === query ? run.state : { status: 'idle' }
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const search = async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setRun({ query, state: { status: 'loading', slow: false } })
    const slow = window.setTimeout(() => {
      setRun((current) => (current.query === query && current.state.status === 'loading' ? { query, state: { status: 'loading', slow: true } } : current))
    }, SLOW_AFTER_MS)
    try {
      const result = await searchOnline(query, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (result.products.length === 0) haptics.warning()
      setRun({ query, state: { status: 'done', result } })
    } catch (error) {
      if (controller.signal.aborted) return
      if (error instanceof OffError) {
        haptics.error()
        setRun({ query, state: { status: 'error', kind: error.kind } })
      } else {
        reportFailure(error)
        setRun({ query, state: { status: 'idle' } })
      }
    } finally {
      window.clearTimeout(slow)
    }
  }

  if (state.status === 'idle' && emptyLocal) {
    return (
      <div data-online="idle">
        <EmptyState
          icon={<Search />}
          title={`Nothing saved matches “${query}”`}
          body="Look it up on Open Food Facts, or add it yourself. Only the search text is sent."
          action={
            <div className="flex flex-col items-center gap-3">
              <Button leading={<Globe className="size-5" />} onClick={() => void search()}>
                Search Open Food Facts
              </Button>
              <div className="flex flex-wrap justify-center gap-1">
                <Button size="sm" variant="ghost" leading={<PackagePlus className="size-4" />} onClick={onCreate}>
                  New food
                </Button>
                {onQuickAdd ? (
                  <Button size="sm" variant="ghost" leading={<Zap className="size-4" />} onClick={onQuickAdd}>
                    Quick add
                  </Button>
                ) : null}
              </div>
            </div>
          }
        />
      </div>
    )
  }

  if (state.status === 'idle') {
    return (
      <div data-online="idle">
        <Button block leading={<Globe className="size-5" />} onClick={() => void search()}>
          Search Open Food Facts
        </Button>
        <p className="mt-2 text-center text-xs text-pretty text-fg-2">Looks up “{query}” online. Only the search text is sent.</p>
      </div>
    )
  }

  if (state.status === 'loading') {
    return (
      <SkeletonGroup label="Searching Open Food Facts" className="hl overflow-hidden rounded-lg border border-line bg-surface-1">
        <div data-online="loading">
          <p className="px-4 pt-3 text-sm text-fg-2">{state.slow ? 'Still searching. Open Food Facts can take a few seconds.' : 'Searching Open Food Facts'}</p>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      </SkeletonGroup>
    )
  }

  if (state.status === 'error') {
    const { title, body } = describeOffError(state.kind)
    return (
      <div role="alert" className="rounded-lg border border-line bg-surface-1 p-4" data-online="error" data-online-error={state.kind}>
        <div className="flex items-start gap-3">
          <CloudOff aria-hidden className="mt-0.5 size-5 shrink-0 text-fg-2" />
          <div className="min-w-0">
            <p className="text-base font-medium text-fg">{title}</p>
            <p className="mt-1 text-sm text-pretty text-fg-2">{body}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" leading={<RotateCcw className="size-4" />} onClick={() => void search()}>
            Try again
          </Button>
          <Button size="sm" variant="ghost" leading={<PackagePlus className="size-4" />} onClick={onCreate}>
            New food
          </Button>
        </div>
      </div>
    )
  }

  const { savedAt, failure } = state.result
  const products = savedBarcodes ? state.result.products.filter((product) => !savedBarcodes.has(product.code)) : state.result.products
  const alreadySaved = state.result.products.length - products.length
  const note =
    failure !== undefined && savedAt !== undefined
      ? `${describeOffError(failure).title}. Showing the answer saved ${formatRelativeDay(savedAt).toLowerCase()}.`
      : savedAt !== undefined
        ? `Answer saved ${formatRelativeDay(savedAt).toLowerCase()}.`
        : undefined

  if (products.length === 0 && alreadySaved > 0) {
    return (
      <p className="text-center text-sm text-pretty text-fg-2" data-online="results">
        Open Food Facts has nothing more: what it found is already on this device.
      </p>
    )
  }

  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface-1 p-4" data-online="empty">
        <p className="text-base font-medium text-fg">Nothing on Open Food Facts for “{query}”</p>
        <p className="mt-1 text-sm text-pretty text-fg-2">Try the brand or a shorter name, scan the barcode, or add the food from its label.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" leading={<PackagePlus className="size-4" />} onClick={onCreate}>
            New food
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div data-online="results">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <span className="eyebrow">Open Food Facts</span>
        <span className="tick">{formatCount(products.length, 'result')}</span>
      </div>
      <div role="list" className={cn('hl overflow-hidden rounded-lg border border-line bg-surface-1', listSeparators, '[&>*+*]:before:left-4')}>
        {products.map((product) => (
          <div key={product.code} role="listitem">
            {renderProduct(product)}
          </div>
        ))}
      </div>
      {note ? <p className="mt-2 text-xs text-pretty text-fg-2">{note}</p> : null}
    </div>
  )
}
