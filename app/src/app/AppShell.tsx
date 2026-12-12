import { Suspense, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigation, useNavigationType } from 'react-router'
import { MiniBar } from '@/features/workout/MiniBar'
import { prefersReducedMotion } from '@/ui/motion'
import { BottomNav } from './BottomNav'
import { isTabRoot } from './nav'

/**
 * The frame every screen renders in.
 *
 * - The routed screen fills the viewport and owns its own scrolling.
 * - The dock floats over the bottom edge: the active-workout mini-bar on every
 *   screen and, on the five tab roots, the pill navigation under it. Its height
 *   is published as `--dock-h` so scroll areas can pad their end.
 * - Navigations run as view transitions started by the router (router.tsx);
 *   the `vt-*` classes name the regions that animate (base.css).
 */
export function AppShell() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const showNav = isTabRoot(location.pathname)
  const dockRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)

  // Publish the dock height.
  useLayoutEffect(() => {
    const dock = dockRef.current
    if (!dock) return
    const root = document.documentElement
    const write = () => root.style.setProperty('--dock-h', `${Math.round(dock.getBoundingClientRect().height)}px`)
    write()
    const observer = new ResizeObserver(write)
    observer.observe(dock)
    return () => {
      observer.disconnect()
      root.style.setProperty('--dock-h', '0px')
    }
  }, [])

  // Fallback for a navigation that did not run as a view transition (no
  // browser support, or a history entry the router has no transition recorded
  // for): a short fade so the new screen still arrives rather than snaps.
  const firstRender = useRef(true)
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const page = pageRef.current
    if (!page || prefersReducedMotion()) return
    if ((document as Document & { activeViewTransition?: unknown }).activeViewTransition) return
    const back = navigationType === 'POP'
    page.animate(
      [{ opacity: 0, transform: back ? 'translateX(-14px)' : 'none' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)' },
    )
  }, [location.key, navigationType])

  return (
    <div data-vaul-drawer-wrapper className="relative h-full overflow-hidden bg-ground">
      <NavigationProgress />
      <div ref={pageRef} className="vt-page h-full">
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </div>

      {/*
        Nothing that wraps the bars may be a backdrop root (a view-transition
        name, a filter, opacity below 1): their glass would have nothing to
        blur. See "Page transitions" in base.css for how each bar is named.
      */}
      <div ref={dockRef} className="dock pointer-events-none absolute inset-x-0 bottom-0 z-(--z-dock) flex flex-col">
        <div aria-hidden className="dock-scrim vt-dock-scrim" />
        <div className="vt-minibar pointer-events-auto empty:hidden">
          <MiniBar />
        </div>
        {showNav ? (
          <div className="px-4 pt-2">
            <BottomNav />
          </div>
        ) : null}
        <div aria-hidden className="dock-foot h-(--dock-foot)" />
      </div>
    </div>
  )
}

/**
 * A thin lime line across the top while a navigation is waiting on something
 * (a screen's code that is not cached yet). It only becomes visible after
 * 200ms, so ordinary navigations never flash it.
 */
function NavigationProgress() {
  const navigation = useNavigation()
  if (navigation.state === 'idle') return null
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className="pointer-events-none absolute inset-x-0 top-0 z-(--z-toast) h-0.5 animate-fade-in overflow-hidden [animation-delay:200ms]"
    >
      <div className="h-full w-1/4 animate-progress rounded-full bg-accent" />
    </div>
  )
}
