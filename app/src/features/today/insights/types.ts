import type { Tone } from '@/ui/tone'

/** What an insight is about. The feed shows at most two per category before it starts filling up. */
export type InsightCategory = 'training' | 'recovery' | 'habit' | 'body' | 'fuel' | 'health'

/** The rule that produced an insight. */
export type InsightKind =
  | 'lift_progress'
  | 'lift_plateau'
  | 'lift_regress'
  | 'deload'
  | 'volume_low'
  | 'volume_none'
  | 'volume_high'
  | 'push_pull'
  | 'records'
  | 'streak_at_risk'
  | 'streak_milestone'
  | 'streak_best'
  | 'protein_low'
  | 'energy_off'
  | 'weight_rate'
  | 'scan_change'
  | 'biomarker'
  | 'sleep_low'

/**
 * One line of the Today feed. Every insight says what was observed (`title`),
 * why it matters (`body`) and where the detail lives (`to`).
 */
export interface Insight {
  /** Stable key, one per subject: `lift_plateau:barbell-squat`. */
  id: string
  kind: InsightKind
  category: InsightCategory
  /**
   * Colour of the row's icon. It encodes meaning like every hue in the app:
   * mint a change for the better, coral something that needs attention,
   * amber nutrition, violet sleep, cyan recovery, neutral an observation.
   */
  tone: Tone
  /** Mono line above the title: the rule and its window. Set in caps, so never a unit. */
  eyebrow: string
  /** What was observed. */
  title: string
  /** Why it matters and what to do about it. */
  body: string
  /** The screen with the detail. */
  to: string
  /** 0-100. Higher is shown first. */
  priority: number
}
