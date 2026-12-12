/**
 * Online look-ups with the device in front: a saved food or a remembered
 * answer is used before Open Food Facts is asked, and a remembered answer
 * stands in when it cannot be reached.
 */
import type { Food, Ts } from '@/data/types'
import { findFoodByBarcode } from './entries'
import { lookupBarcode, OffError, searchProducts, type OffErrorKind, type OffProduct, type OffRequestOptions } from './off'
import { offCache } from './offCache'

export interface OnlineSearch {
  products: OffProduct[]
  /** When the answer was given, if it came from the device rather than the network just now. */
  savedAt?: Ts
  /** Why the network could not be used, when a saved answer is standing in for it. */
  failure?: OffErrorKind
}

/**
 * Search Open Food Facts by name. An answer from the last day is reused
 * without a request; an older one is used only if the service cannot be
 * reached. Throws `OffError` when there is no answer at all.
 */
export async function searchOnline(query: string, options: OffRequestOptions = {}): Promise<OnlineSearch> {
  const cached = await offCache.search(query)
  if (cached?.fresh) return { products: cached.value, savedAt: cached.ts }
  try {
    const products = await searchProducts(query, options)
    await offCache.putSearch(query, products)
    return { products }
  } catch (error) {
    if (error instanceof OffError && cached) return { products: cached.value, savedAt: cached.ts, failure: error.kind }
    throw error
  }
}

export type BarcodeResult =
  /** Already a food on this device. */
  | { kind: 'food'; food: Food }
  /** Known to Open Food Facts; not saved here yet. */
  | { kind: 'product'; product: OffProduct; savedAt?: Ts }
  /** Open Food Facts does not have it. */
  | { kind: 'missing' }
  /** Not on the device, and Open Food Facts could not be asked. */
  | { kind: 'error'; error: OffErrorKind }

/**
 * Find what a barcode is: a food on the device first (no network at all),
 * then a remembered answer, then Open Food Facts.
 */
export async function resolveBarcode(barcode: string, options: OffRequestOptions = {}): Promise<BarcodeResult> {
  const food = await findFoodByBarcode(barcode)
  if (food) return { kind: 'food', food }

  const cached = await offCache.product(barcode)
  if (cached?.fresh) return cached.value ? { kind: 'product', product: cached.value, savedAt: cached.ts } : { kind: 'missing' }

  try {
    const product = await lookupBarcode(barcode, options)
    await offCache.putProduct(barcode, product)
    return product ? { kind: 'product', product } : { kind: 'missing' }
  } catch (error) {
    if (!(error instanceof OffError)) throw error
    if (cached?.value) return { kind: 'product', product: cached.value, savedAt: cached.ts }
    return { kind: 'error', error: error.kind }
  }
}
