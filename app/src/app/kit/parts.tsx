import type { ReactNode } from 'react'
import { cn } from '@/ui/cn'

/** One gallery section. `e2e/kit.mjs` screenshots each `[data-kit-section]`. */
export function KitSection({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section data-kit-section={id} id={`kit-${id}`} className="scroll-mt-4 border-t border-line py-8 first:border-t-0 first:pt-2">
      <header className="mb-5">
        <h2 className="heading text-2xl">{title}</h2>
        {note ? <p className="mt-1 text-sm text-fg-2">{note}</p> : null}
      </header>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  )
}

/** A labelled specimen. */
export function Demo({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div>
      <div className="tick mb-2.5">{label}</div>
      <div className={cn('flex flex-col gap-3', className)}>{children}</div>
    </div>
  )
}

/** Specimens side by side, wrapping. */
export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>
}
