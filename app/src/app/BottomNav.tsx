import { NavLink, useLocation } from 'react-router'
import { cn } from '@/ui/cn'
import { haptics } from '@/ui/haptics'
import { requestScrollTop } from '@/ui/scroll'
import { TABS, tabIndex } from './nav'

/**
 * Floating pill navigation for the five tab roots. A hairline thumb springs to
 * the active tab; the active icon is the only lime on the bar.
 *
 * The pill is backed glass over the scrolling page (`glass-plate` and
 * `glass-backed`, base.css): the page shows through as a haze and cannot be
 * read through it, with or without the blur. `vt-nav` names the pill for page
 * transitions on the glass element itself. On a wrapper the name would cut the
 * pill off from the page it blurs.
 */
export function BottomNav() {
  const location = useLocation()
  const active = tabIndex(location.pathname)

  return (
    <nav aria-label="Main" className="pointer-events-auto relative mx-auto h-16 w-full max-w-md">
      <span aria-hidden className="glass-plate absolute inset-0 rounded-full" />
      <div className="vt-nav glass-backed hl-strong absolute inset-0 flex items-stretch rounded-full border border-line-strong p-1.5 shadow-float">
        {/* Thumb: one fifth of the track, moved by transform only. */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/5)] rounded-full',
            'border border-line bg-white/8 transition-[translate,opacity] duration-(--dur-spring) ease-spring',
            active === -1 && 'opacity-0',
          )}
          style={{ translate: `${Math.max(0, active) * 100}% 0` }}
        />
        {TABS.map((tab, index) => {
          const Icon = tab.icon
          const isActive = index === active
          return (
            <NavLink
              key={tab.id}
              to={tab.path}
              end
              aria-label={tab.label}
              onClick={(event) => {
                haptics.select()
                if (isActive) {
                  // Tapping the tab you are on scrolls it back to the top.
                  event.preventDefault()
                  requestScrollTop()
                }
              }}
              className="relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full outline-offset-[-2px]"
            >
              <Icon
                aria-hidden
                strokeWidth={isActive ? 2.25 : 1.75}
                className={cn(
                  'size-[22px] transition-[color,scale] duration-(--dur-spring) ease-spring',
                  isActive ? 'scale-105 text-accent' : 'text-fg-2',
                )}
              />
              <span
                className={cn(
                  'font-mono text-micro leading-none font-medium tracking-[0.06em] uppercase transition-colors duration-(--dur-base)',
                  isActive ? 'text-fg' : 'text-fg-2',
                )}
              >
                {tab.label}
              </span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
