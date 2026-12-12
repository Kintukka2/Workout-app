import { Mark, Wordmark } from '@/ui/Logo'
import { Num } from '@/ui/Num'
import { Demo, KitSection, Row } from './parts'

const SURFACES = [
  ['ground', '#000000', 'bg-ground'],
  ['surface-1', '#0B0C0E', 'bg-surface-1'],
  ['surface-2', '#111315', 'bg-surface-2'],
  ['surface-3', '#181B1E', 'bg-surface-3'],
  ['surface-4', '#202428', 'bg-surface-4'],
] as const

const INKS = [
  ['fg', '#F4F5F2', 'bg-fg'],
  ['fg-2', '#A4A8A1', 'bg-fg-2'],
  ['fg-3', '#6C706B', 'bg-fg-3'],
] as const

const HUES = [
  ['accent', '#C8FF2E', 'bg-accent', 'action, highlight'],
  ['cyan', '#5CE1E6', 'bg-cyan', 'recovery, water'],
  ['violet', '#9B8CFF', 'bg-violet', 'sleep'],
  ['amber', '#FFB547', 'bg-amber', 'energy, nutrition'],
  ['coral', '#FF5A52', 'bg-coral', 'heart, alerts'],
  ['mint', '#3DFFA8', 'bg-mint', 'in range, positive'],
] as const

function Swatch({ name, hex, className, note }: { name: string; hex: string; className: string; note?: string }) {
  return (
    <div className="min-w-0 flex-1 basis-[30%]">
      <div className={`h-12 rounded-sm border border-line ${className}`} />
      <div className="mt-1.5 truncate text-xs font-medium text-fg">{name}</div>
      <div className="tick truncate">{note ?? hex}</div>
    </div>
  )
}

export function Foundations() {
  return (
    <KitSection id="foundations" title="Foundations" note="True black, stepped surfaces, hairlines, one accent.">
      <Demo label="Brand">
        <Row className="gap-6">
          <Mark size={56} className="text-accent" title="SOMA mark" />
          <Wordmark className="text-3xl" />
        </Row>
      </Demo>

      <Demo label="Surfaces">
        <Row>
          {SURFACES.map(([name, hex, className]) => (
            <Swatch key={name} name={name} hex={hex} className={className} />
          ))}
        </Row>
      </Demo>

      <Demo label="Ink">
        <Row>
          {INKS.map(([name, hex, className]) => (
            <Swatch key={name} name={name} hex={hex} className={className} />
          ))}
        </Row>
      </Demo>

      <Demo label="Accent and data hues">
        <Row>
          {HUES.map(([name, hex, className, note]) => (
            <Swatch key={name} name={`${name} ${hex}`} hex={hex} className={className} note={note} />
          ))}
        </Row>
      </Demo>

      <Demo label="Display · Barlow Condensed 600">
        <div className="flex items-baseline gap-2">
          <span className="display text-6xl leading-none">82.4</span>
          <span className="unit">kg</span>
        </div>
        <div className="flex items-baseline gap-4">
          <span className="display text-5xl leading-none">6,480</span>
          <span className="display text-4xl leading-none text-fg-2">1:05:09</span>
        </div>
        <div className="heading text-3xl">Upper body · Push</div>
      </Demo>

      <Demo label="Dot matrix · Doto">
        <div className="flex items-baseline gap-3">
          <span className="dot text-6xl leading-none text-accent">87</span>
          <span className="dot text-4xl leading-none">02:30</span>
        </div>
      </Demo>

      <Demo label="Dot matrix in the thousands: set with Num, a gap where the comma would stand">
        <div className="flex items-baseline gap-2">
          <Num value={21953} className="dot text-5xl leading-none text-fg" />
          <span className="unit">kg</span>
        </div>
        <div className="flex items-baseline gap-6">
          <Num value={2188} className="dot text-4xl leading-none text-fg" />
          <Num value={1284650} className="dot text-3xl leading-none text-fg-2" />
        </div>
      </Demo>

      <Demo label="Text · Inter">
        <p className="text-lg font-semibold">Card title, 18 semibold</p>
        <p className="text-md">Input and button text, 16. 0123456789</p>
        <p className="text-base">Body and rows, 15. The quick brown fox jumps over the lazy dog.</p>
        <p className="text-sm text-fg-2">Secondary text, 13, in fg-2. Last trained 3 days ago.</p>
        <p className="text-xs text-fg-2">Caption, 12.</p>
      </Demo>

      <Demo label="Mono · JetBrains Mono">
        <div className="eyebrow">Readiness · Volume · 7D</div>
        <div className="tick">Tick 10 · 0 25 50 75 100 · Mon Tue Wed</div>
      </Demo>

      <Demo label="Radii 6 · 10 · 14 · 20 · 28 · full">
        <Row>
          {['rounded-xs', 'rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl', 'rounded-full'].map((r) => (
            <div key={r} className={`hl size-14 border border-line-strong bg-surface-2 ${r}`} />
          ))}
        </Row>
      </Demo>
    </KitSection>
  )
}
