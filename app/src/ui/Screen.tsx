import { ArrowLeft } from 'lucide-react'
import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { cn } from './cn'
import { IconButton } from './IconButton'
import { ScreenScrollProvider, useScrollRestoration } from './scroll'

const TAB_ROOTS = ['/train', '/stats', '/body', '/fuel']

/** Where Back goes when the screen was opened directly and there is no history. */
function fallbackPath(pathname: string): string {
  const first = '/' + (pathname.split('/').filter(Boolean)[0] ?? '')
  return TAB_ROOTS.includes(first) && first !== pathname ? first : '/'
}

export interface ScreenProps {
  /** Shown in the header in condensed caps. */
  title?: ReactNode
  /** Mono line above the title: a date, a parent, a count. */
  eyebrow?: ReactNode
  /**
   * Back button. Default true. A string is the path to go to when there is no
   * in-app history to pop (the screen was opened from a link or a reload).
   */
  back?: boolean | string
  /** Replaces the default back behaviour, for guarded exits. */
  onBack?: () => void
  /** Right side of the header: one or two `IconButton`s. */
  actions?: ReactNode
  /** Pinned under the header: tabs, a search field, filter chips. */
  subheader?: ReactNode
  /** Pinned to the bottom edge, above the mini-bar: the screen's primary action. */
  footer?: ReactNode
  children?: ReactNode
  /** Apply the 20px page gutter to the body. Default true. */
  padded?: boolean
  className?: string
  bodyClassName?: string
  /** The scroll element, for virtualised lists. `useScreenScroll()` gives the same ref to descendants. */
  scrollRef?: Ref<HTMLDivElement>
}

/**
 * A pushed screen: header with back, title and actions, one scroll area,
 * safe areas handled, scroll position restored on back. Tab roots use
 * `TabScreen` instead.
 */
export function Screen({
  title,
  eyebrow,
  back = true,
  onBack,
  actions,
  subheader,
  footer,
  children,
  padded = true,
  className,
  bodyClassName,
  scrollRef,
}: ScreenProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(scrollRef, () => bodyRef.current as HTMLDivElement, [])
  useScrollRestoration(bodyRef, { mode: 'history' })

  const navigate = useNavigate()
  const location = useLocation()

  const goBack = () => {
    if (onBack) {
      onBack()
      return
    }
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (index > 0) void navigate(-1)
    else void navigate(typeof back === 'string' ? back : fallbackPath(location.pathname), { replace: true })
  }

  return (
    <div className={cn('screen flex h-full flex-col bg-ground', className)}>
      <header className="screen-header relative z-(--z-header) shrink-0 bg-ground pt-safe">
        <div className={cn('flex h-14 items-center gap-1 pr-2', back ? 'pl-1.5' : 'pl-gutter')}>
          {back ? (
            <IconButton label="Back" onClick={goBack}>
              <ArrowLeft />
            </IconButton>
          ) : null}
          <div className="min-w-0 flex-1 pr-2">
            {eyebrow ? <div className="tick truncate">{eyebrow}</div> : null}
            {title ? <h1 className="heading truncate text-xl leading-6">{title}</h1> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
        </div>
        {subheader ? <div className="px-gutter pb-3">{subheader}</div> : null}
      </header>

      <ScreenScrollProvider value={bodyRef}>
        <div
          ref={bodyRef}
          className={cn('screen-body scroll-y min-h-0 flex-1 pt-2', padded && 'px-gutter', footer ? 'pb-6' : 'pb-dock', bodyClassName)}
        >
          {children}
        </div>
      </ScreenScrollProvider>

      {footer ? (
        <div className="shrink-0 border-t border-line bg-ground px-gutter pt-3 pb-[calc(max(var(--dock-h),var(--safe-bottom))+0.75rem)]">
          {footer}
        </div>
      ) : null}
    </div>
  )
}

export interface TabScreenProps {
  /** Large condensed title: TODAY, TRAIN. */
  title: ReactNode
  /** Mono line above the title: the date, a status. */
  eyebrow?: ReactNode
  /** Right side of the header. */
  actions?: ReactNode
  /** Sticks to the top once the title has scrolled away: tabs, chips. */
  subheader?: ReactNode
  children?: ReactNode
  padded?: boolean
  className?: string
  bodyClassName?: string
  scrollRef?: Ref<HTMLDivElement>
}

/**
 * A tab root. The large title scrolls with the content; the floating tab bar
 * and the mini-bar are drawn by the shell, and the body already leaves room
 * for them. Each tab keeps its scroll position when you come back to it.
 */
export function TabScreen({ title, eyebrow, actions, subheader, children, padded = true, className, bodyClassName, scrollRef }: TabScreenProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(scrollRef, () => bodyRef.current as HTMLDivElement, [])
  useScrollRestoration(bodyRef, { mode: 'always' })

  return (
    <div className={cn('screen flex h-full flex-col bg-ground', className)}>
      <ScreenScrollProvider value={bodyRef}>
        <div ref={bodyRef} className={cn('screen-body scroll-y min-h-0 flex-1 pt-safe pb-dock', bodyClassName)}>
          <header className="flex items-end justify-between gap-3 px-gutter pt-5 pb-4">
            <div className="min-w-0">
              {eyebrow ? <div className="eyebrow mb-1.5 truncate">{eyebrow}</div> : null}
              <h1 className="heading text-3xl">{title}</h1>
            </div>
            {actions ? <div className="-mr-2 flex shrink-0 items-center">{actions}</div> : null}
          </header>
          {subheader ? (
            <div className="sticky top-0 z-(--z-header) bg-ground/85 px-gutter py-2 backdrop-blur-md">{subheader}</div>
          ) : null}
          <div className={cn(padded && 'px-gutter')}>{children}</div>
        </div>
      </ScreenScrollProvider>
    </div>
  )
}
