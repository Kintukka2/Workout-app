/**
 * Read and write a nested value by a dot path (`referenceRanges.bodyFatPct.low`,
 * `dexa.regions.2.fatPct`). Writes never mutate: they return a copy, and a
 * container left empty by clearing its last value is removed, so a document
 * never carries `{ segmentalFatKg: {} }`.
 */

type Container = Record<string, unknown> | unknown[]

function isContainer(value: unknown): value is Container {
  return typeof value === 'object' && value !== null
}

function isIndex(key: string): boolean {
  return /^\d+$/.test(key)
}

/** The value at `path`, or `undefined` when any step is missing. */
export function getAt(root: unknown, path: string): unknown {
  let node: unknown = root
  for (const key of path.split('.')) {
    if (!isContainer(node)) return undefined
    node = (node as Record<string, unknown>)[key]
  }
  return node
}

function isEmpty(value: unknown): boolean {
  if (value === undefined) return true
  if (Array.isArray(value)) return false // a list keeps its place even when empty, so indices stay stable
  return isContainer(value) && Object.keys(value).length === 0
}

function write(node: unknown, keys: readonly string[], value: unknown): unknown {
  const [key, ...rest] = keys
  const next = rest.length === 0 ? value : write(isContainer(node) ? (node as Record<string, unknown>)[key] : undefined, rest, value)

  if (Array.isArray(node) || (!isContainer(node) && isIndex(key))) {
    const copy = Array.isArray(node) ? [...node] : []
    copy[Number(key)] = next
    return copy
  }
  const copy: Record<string, unknown> = isContainer(node) ? { ...(node as Record<string, unknown>) } : {}
  if (isEmpty(next)) delete copy[key]
  else copy[key] = next
  return copy
}

/** A copy of `root` with `path` set to `value`. `undefined` removes the value. */
export function setAt<T>(root: T, path: string, value: unknown): T {
  return write(root, path.split('.'), value) as T
}
