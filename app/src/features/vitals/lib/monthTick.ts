/** Axis labels for a marker history that runs over more than one year. */
import { formatDate } from '@/ui/format'

/**
 * A month label for a long time axis: `MAR`, `MAY`, with the year on the first
 * label and wherever it changes (`MAR 2026`, `JAN 2027`). A two-digit year
 * after a month reads as a day of the month, so the year is given in full and
 * once. `previous` is the moment of the label drawn before this one.
 */
export function monthTick(x: number, previous?: number): string {
  const date = new Date(x)
  // `month` is "March 2026": the name is cut to the three letters every other date in the app uses.
  const month = formatDate(x, 'month').slice(0, 3)
  return previous !== undefined && new Date(previous).getFullYear() === date.getFullYear() ? month : `${month} ${date.getFullYear()}`
}
