/**
 * What Open Food Facts has already answered, kept on the device so a repeated
 * search or scan needs no connection.
 *
 * The cache is one bookkeeping row (`metaRepo`): it is not user data, is not
 * part of backups, and goes when all data is cleared. Foods the owner
 * actually logs are saved as foods; this only remembers answers.
 */
import { metaRepo } from '@/data/repos'
import type { Ts } from '@/data/types'
import type { OffProduct } from './off'

const CACHE_KEY = 'fuel.offCache'
const MAX_SEARCHES = 30
const MAX_PRODUCTS = 200

/** A cached search answers without the network for a day; after that it is only a fallback. */
export const SEARCH_FRESH_MS = 24 * 60 * 60 * 1000
/** A product's nutrition table changes rarely. */
export const PRODUCT_FRESH_MS = 30 * 24 * 60 * 60 * 1000

interface CachedSearch {
  ts: Ts
  products: OffProduct[]
}

interface CachedProduct {
  ts: Ts
  /** `null`: Open Food Facts did not know the barcode. */
  product: OffProduct | null
}

export interface OffCache {
  v: 1
  searches: Record<string, CachedSearch>
  products: Record<string, CachedProduct>
}

export function emptyCache(): OffCache {
  return { v: 1, searches: {}, products: {} }
}

/** The key a search is remembered under: case and spacing do not matter. */
export function searchKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Keep the newest `max` entries of a record of timestamped values. */
function newest<T extends { ts: Ts }>(record: Record<string, T>, max: number): Record<string, T> {
  const entries = Object.entries(record)
  if (entries.length <= max) return record
  return Object.fromEntries(entries.sort((a, b) => b[1].ts - a[1].ts).slice(0, max))
}

/** A copy of the cache with a search remembered. Its products are remembered by barcode too. Pure. */
export function withSearch(cache: OffCache, query: string, products: readonly OffProduct[], now: Ts): OffCache {
  const byCode = { ...cache.products }
  for (const product of products) byCode[product.code] = { ts: now, product }
  return {
    v: 1,
    searches: newest({ ...cache.searches, [searchKey(query)]: { ts: now, products: [...products] } }, MAX_SEARCHES),
    products: newest(byCode, MAX_PRODUCTS),
  }
}

/** A copy of the cache with a barcode look-up remembered, found or not. Pure. */
export function withProduct(cache: OffCache, barcode: string, product: OffProduct | null, now: Ts): OffCache {
  return { ...cache, products: newest({ ...cache.products, [barcode]: { ts: now, product } }, MAX_PRODUCTS) }
}

function isCache(value: unknown): value is OffCache {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as OffCache).v === 1 &&
    typeof (value as OffCache).searches === 'object' &&
    typeof (value as OffCache).products === 'object'
  )
}

async function read(): Promise<OffCache> {
  try {
    const stored = await metaRepo.get<unknown>(CACHE_KEY)
    return isCache(stored) ? stored : emptyCache()
  } catch {
    return emptyCache()
  }
}

async function write(cache: OffCache): Promise<void> {
  try {
    await metaRepo.set(CACHE_KEY, cache)
  } catch {
    // A cache that cannot be written is only a slower next search.
  }
}

export interface CachedAnswer<T> {
  value: T
  /** When Open Food Facts gave this answer. */
  ts: Ts
  /** Recent enough to use without asking again. */
  fresh: boolean
}

export const offCache = {
  async search(query: string, now: Ts = Date.now()): Promise<CachedAnswer<OffProduct[]> | undefined> {
    const hit = (await read()).searches[searchKey(query)]
    return hit ? { value: hit.products, ts: hit.ts, fresh: now - hit.ts < SEARCH_FRESH_MS } : undefined
  },

  async product(barcode: string, now: Ts = Date.now()): Promise<CachedAnswer<OffProduct | null> | undefined> {
    const hit = (await read()).products[barcode]
    // "Not found" is only trusted for a day: products get added all the time.
    return hit ? { value: hit.product, ts: hit.ts, fresh: now - hit.ts < (hit.product ? PRODUCT_FRESH_MS : SEARCH_FRESH_MS) } : undefined
  },

  async putSearch(query: string, products: readonly OffProduct[], now: Ts = Date.now()): Promise<void> {
    await write(withSearch(await read(), query, products, now))
  },

  async putProduct(barcode: string, product: OffProduct | null, now: Ts = Date.now()): Promise<void> {
    await write(withProduct(await read(), barcode, product, now))
  },

  async clear(): Promise<void> {
    try {
      await metaRepo.remove(CACHE_KEY)
    } catch {
      // Nothing to clear.
    }
  },
}
