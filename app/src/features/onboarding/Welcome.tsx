import type { CSSProperties } from 'react'
import { Button } from '@/ui/Button'
import { MARK_PATH } from '@/ui/Logo'
import './onboarding.css'

const TICKS = 60
const SIZE = 248
const CENTRE = SIZE / 2
const DEG = Math.PI / 180

/**
 * The SOMA mark inside an instrument dial. On arrival the ticks light up once
 * round the dial, the mark draws itself and a glow settles behind it.
 */
function BrandDial() {
  return (
    <div className="relative grid place-items-center" style={{ width: SIZE, height: SIZE }} role="img" aria-label="SOMA">
      <div
        aria-hidden
        className="onb-glow absolute inset-10 rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgb(200 255 46 / 0.2), rgb(200 255 46 / 0.06) 55%, transparent)' }}
      />
      <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} fill="none" className="absolute inset-0">
        <circle cx={CENTRE} cy={CENTRE} r={88} stroke="var(--color-line-strong)" strokeWidth={1} />
        {Array.from({ length: TICKS }, (_, i) => {
          // Start at twelve o'clock and run clockwise.
          const angle = (i / TICKS) * 360 - 90
          const major = i % 5 === 0
          const inner = major ? 104 : 109
          const outer = 116
          const cos = Math.cos(angle * DEG)
          const sin = Math.sin(angle * DEG)
          return (
            <line
              key={i}
              className="onb-tick"
              x1={CENTRE + inner * cos}
              y1={CENTRE + inner * sin}
              x2={CENTRE + outer * cos}
              y2={CENTRE + outer * sin}
              strokeWidth={major ? 1.5 : 1}
              strokeLinecap="round"
              style={{ '--onb-i': i, '--onb-rest': major ? 0.75 : 0.38 } as CSSProperties}
            />
          )
        })}
      </svg>
      <svg aria-hidden viewBox="0 0 48 48" width={124} height={124} fill="none" className="relative text-accent">
        <path
          className="onb-mark"
          d={MARK_PATH}
          stroke="currentColor"
          strokeWidth={5}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
        />
      </svg>
    </div>
  )
}

export interface WelcomeProps {
  onStart: () => void
  onSkip: () => void
  busy: boolean
}

/** The first thing a new owner sees: the mark, the name, what this is, and the way in. */
export function Welcome({ onStart, onSkip, busy }: WelcomeProps) {
  return (
    <div className="flex h-full flex-col bg-ground px-gutter pt-safe">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        <BrandDial />
        <h1 aria-label="SOMA" className="mt-8 font-display text-4xl leading-none font-semibold text-fg">
          {'SOMA'.split('').map((letter, i) => (
            <span key={i} aria-hidden className="onb-letter mx-[0.16em]" style={{ '--onb-i': i } as CSSProperties}>
              {letter}
            </span>
          ))}
        </h1>
        <p className="onb-after mt-5 max-w-[26ch] text-center text-pretty text-md text-fg-2">
          Training, body and health, read from one instrument panel.
        </p>
      </div>

      <div className="onb-actions pb-[calc(var(--safe-bottom)+1.25rem)]">
        <p className="tick mb-5 text-center">Kept on this phone · No account · About a minute</p>
        <Button variant="primary" size="lg" block onClick={onStart}>
          Set up
        </Button>
        <Button variant="ghost" block loading={busy} onClick={onSkip} className="mt-1.5 text-fg-2">
          Skip for now
        </Button>
      </div>
    </div>
  )
}
