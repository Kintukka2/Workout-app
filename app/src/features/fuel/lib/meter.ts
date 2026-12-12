/**
 * The shape of a meter that shows an amount against its target and can run
 * past it. Pure.
 */

export interface MeterShape {
  /** How far past the target the amount is; 0 while it is not. */
  over: number
  /** What the full width of the bar stands for: the target, or the amount once it is past the target. */
  whole: number
  /** Share of the bar filled up to the target, 0 to 1. */
  reached: number
  /** Where the target sits on the bar, 0 to 1: at the end until the amount passes it. */
  target: number
}

/**
 * Up to the target the bar is the target wide and fills towards its end. Past
 * the target a full bar would hide by how much, so the bar is rescaled to hold
 * the whole amount: the target moves in from the end, and what lies between
 * it and the end is the overshoot.
 */
export function meterShape(value: number, target: number): MeterShape {
  const amount = Math.max(0, value)
  const goal = Math.max(0, target)
  const whole = Math.max(amount, goal, 1)
  return { over: Math.max(0, amount - goal), whole, reached: Math.min(amount, goal) / whole, target: goal / whole }
}
