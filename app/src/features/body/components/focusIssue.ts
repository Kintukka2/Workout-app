/**
 * Stepping through the fields of the scan editor that have an issue. The
 * editor marks them with `data-flagged`.
 */

/** Scroll the next field that has an issue into view and focus it. Returns its id, or `null` when there is none. */
export function focusNextIssue(container: HTMLElement | null, after: string | null): string | null {
  const flagged = [...(container?.querySelectorAll<HTMLElement>('[data-flagged]') ?? [])]
  if (flagged.length === 0) return null
  const index = flagged.findIndex((element) => element.dataset.field === after)
  const next = flagged[(index + 1) % flagged.length]
  next.scrollIntoView({ block: 'center', behavior: 'smooth' })
  next.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
  return next.dataset.field ?? null
}
