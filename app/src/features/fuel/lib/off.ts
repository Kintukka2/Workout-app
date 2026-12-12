/**
 * Open Food Facts client: the only code in the app that talks to the network.
 *
 * It is called in two situations only, both started by the owner: tapping
 * "search online" for a name, and looking up a barcode that is not saved on
 * the device. A request carries the query or the barcode and nothing else: no
 * cookies, no referrer, no identifiers.
 *
 * Endpoints (checked against the live service on 2026-12-12):
 *
 *   name     GET https://search.openfoodfacts.org/search?q=...
 *            -> { hits: [...] }. The older full-text search on
 *            world.openfoodfacts.org now answers anonymous requests with an
 *            account page, so it is not used.
 *   barcode  GET https://world.openfoodfacts.org/api/v2/product/<code>.json
 *            -> { status: 1, product } or { status: 0 } when unknown.
 *
 * Both send CORS headers, so the browser may read the answers. Nothing here
 * touches storage; caching lives in `offCache.ts`.
 */
import type { Food, FoodServing, Macros } from '@/data/types'
import { KJ_PER_KCAL, round } from '@/domain/units'
import { macrosToKcal } from '@/domain/nutrition'

/** A product as the app needs it: a name and what 100 g (or 100 ml) contains. */
export interface OffProduct {
  /** The barcode. */
  code: string
  name: string
  brand?: string
  /** Pack size as printed: `500 g`. */
  quantity?: string
  per100: Macros
  serving?: FoodServing
  liquid?: boolean
}

const SEARCH_ENDPOINT = 'https://search.openfoodfacts.org/search'
const PRODUCT_ENDPOINT = 'https://world.openfoodfacts.org/api/v2/product'

/** The only fields asked for: enough to name a product and read its nutrition table. */
export const OFF_FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'generic_name',
  'brands',
  'quantity',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutriments',
].join(',')

export const SEARCH_PAGE_SIZE = 24

export function searchUrl(query: string): string {
  const params = new URLSearchParams({ q: query.trim(), page_size: String(SEARCH_PAGE_SIZE), fields: OFF_FIELDS })
  return `${SEARCH_ENDPOINT}?${params.toString()}`
}

export function productUrl(barcode: string): string {
  return `${PRODUCT_ENDPOINT}/${encodeURIComponent(barcode)}.json?fields=${OFF_FIELDS}`
}

// --- reading what comes back ----------------------------------------------------------

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A non-negative number from a JSON number or a numeric string (`"12,5"` included). */
function num(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value.trim().replace(',', '.')) : Number.NaN
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function text(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed === '' ? undefined : trimmed
}

/** Lower-case words of a text, for matching a name against the query. */
function words(value: string): string[] {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/**
 * The product's name. Entries often carry a main-language name and an
 * English one, and either can be the junk one, so when there is a query the
 * name that mentions it wins.
 */
function pickName(raw: Json, queryWords: readonly string[]): string | undefined {
  const candidates = [text(raw.product_name), text(raw.product_name_en), text(raw.generic_name)].filter(
    (name): name is string => name !== undefined,
  )
  if (candidates.length === 0) return undefined
  if (queryWords.length > 0) {
    const matching = candidates.find((name) => {
      const own = words(name)
      return queryWords.some((q) => own.some((w) => w.startsWith(q)))
    })
    if (matching) return matching
  }
  return candidates[0]
}

/**
 * The first brand, readable. The product endpoint gives `"Arla, Arla Foods"`;
 * the search endpoint gives tags such as `["xx:western-family"]`.
 */
function pickBrand(value: unknown): string | undefined {
  const first = Array.isArray(value) ? value.find((v) => typeof v === 'string') : typeof value === 'string' ? value.split(',')[0] : undefined
  const raw = text(first)
  if (!raw) return undefined
  const untagged = raw.replace(/^[a-z]{2,3}:/i, '')
  const tag = untagged !== raw
  let brand = tag ? untagged.replace(/-/g, ' ') : untagged
  // All capitals or a lower-case tag: set it in title case.
  if (brand === brand.toUpperCase() || (tag && brand === brand.toLowerCase())) {
    brand = brand.toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (_, lead: string, letter: string) => lead + letter.toUpperCase())
  }
  return brand.trim() || undefined
}

const LIQUID_UNIT = /(^|[\d\s])(ml|cl|dl|l|litre|liter|litres|liters|fl\.? ?oz)\b/i
const SOLID_UNIT = /(^|[\d\s])(g|kg|mg|oz|lb)\b/i

/** A product sold and served by volume: its "per 100" is per 100 ml. */
function isLiquid(raw: Json): boolean {
  const unit = text(raw.serving_quantity_unit)?.toLowerCase()
  if (unit) return unit === 'ml' || unit === 'cl' || unit === 'l'
  const quantity = text(raw.quantity)
  return quantity !== undefined && LIQUID_UNIT.test(quantity) && !SOLID_UNIT.test(quantity)
}

/** Energy and macros per 100 g. `undefined` when the product has no usable nutrition table. */
function pickNutrition(nutriments: unknown): Macros | undefined {
  if (!isObject(nutriments)) return undefined
  const proteinG = num(nutriments.proteins_100g)
  const carbsG = num(nutriments.carbohydrates_100g)
  const fatG = num(nutriments.fat_100g)
  const kj = num(nutriments['energy-kj_100g']) ?? num(nutriments.energy_100g)
  let kcal = num(nutriments['energy-kcal_100g']) ?? (kj !== undefined ? kj / KJ_PER_KCAL : undefined)
  if (kcal === undefined && proteinG === undefined && carbsG === undefined && fatG === undefined) return undefined
  const macros = { proteinG: proteinG ?? 0, carbsG: carbsG ?? 0, fatG: fatG ?? 0 }
  kcal ??= macrosToKcal(macros)
  // 100 g cannot hold more than 100 g of anything, or more energy than pure fat.
  if (kcal > 950 || macros.proteinG > 100 || macros.carbsG > 100 || macros.fatG > 100) return undefined
  const out: Macros = {
    kcal: Math.round(kcal),
    proteinG: round(macros.proteinG, 1),
    carbsG: round(macros.carbsG, 1),
    fatG: round(macros.fatG, 1),
  }
  const fiberG = num(nutriments.fiber_100g)
  const sugarG = num(nutriments.sugars_100g)
  const saturatedFatG = num(nutriments['saturated-fat_100g'])
  const saltG = num(nutriments.salt_100g)
  if (fiberG !== undefined && fiberG <= 100) out.fiberG = round(fiberG, 1)
  if (sugarG !== undefined && sugarG <= 100) out.sugarG = round(sugarG, 1)
  if (saturatedFatG !== undefined && saturatedFatG <= 100) out.saturatedFatG = round(saturatedFatG, 1)
  if (saltG !== undefined && saltG <= 100) out.saltG = round(saltG, 2)
  return out
}

/** A text that is nothing but an amount: `100 g`, `500ml`, `0,33 l`. */
const PLAIN_AMOUNT = /^\d+([.,]\d+)?\s*(g|kg|ml|cl|dl|l)\.?$/i

/** The serving the packet names, when it says more than "100 g". */
function pickServing(raw: Json): FoodServing | undefined {
  const grams = num(raw.serving_quantity)
  if (grams === undefined || grams <= 0 || grams > 2000) return undefined
  const printed = text(raw.serving_size)
  // "1 pot (150 g)" reads better without the bracket; the grams are shown next to it anyway.
  const label = printed?.replace(/\s*\(.*$/, '').trim()
  const named = label !== undefined && label !== '' && !PLAIN_AMOUNT.test(label)
  if (!named && Math.abs(grams - 100) < 0.5) return undefined
  return { label: named ? (label as string).slice(0, 28) : '1 serving', grams: round(grams, 1) }
}

/**
 * One product from either endpoint. `undefined` for anything the app cannot
 * use: no barcode, no name or no nutrition table.
 */
export function parseProduct(raw: unknown, query = ''): OffProduct | undefined {
  if (!isObject(raw)) return undefined
  const code = text(raw.code)?.replace(/\D/g, '')
  const name = pickName(raw, words(query))
  const per100 = pickNutrition(raw.nutriments)
  if (!code || !name || !per100) return undefined
  const product: OffProduct = { code, name: name.slice(0, 80), per100 }
  const brand = pickBrand(raw.brands)
  const quantity = text(raw.quantity)
  const serving = pickServing(raw)
  if (brand) product.brand = brand.slice(0, 40)
  if (quantity) product.quantity = quantity.slice(0, 24)
  if (serving) product.serving = serving
  if (isLiquid(raw)) product.liquid = true
  return product
}

/** The usable products of a name search, in the service's order, each barcode once. */
export function parseSearchResponse(json: unknown, query = ''): OffProduct[] {
  const hits = isObject(json) ? (Array.isArray(json.hits) ? json.hits : Array.isArray(json.products) ? json.products : []) : []
  const seen = new Set<string>()
  const out: OffProduct[] = []
  for (const hit of hits) {
    const product = parseProduct(hit, query)
    if (!product || seen.has(product.code)) continue
    seen.add(product.code)
    out.push(product)
  }
  return out
}

/** The product of a barcode look-up, or `null` when the service does not know the barcode. */
export function parseProductResponse(json: unknown): OffProduct | null {
  if (!isObject(json) || !isObject(json.product)) return null
  if (json.status === 0 || json.status === 'failure') return null
  return parseProduct({ code: json.code, ...json.product }) ?? null
}

// --- products as foods ---------------------------------------------------------------

/** Id prefix of a product that is on screen but not saved yet. */
export const OFF_ID_PREFIX = 'off:'

/** What `foodsRepo.create()` needs to keep a product on the device. */
export type OffFoodInput = Pick<Food, 'name' | 'per100' | 'servings' | 'barcode' | 'isCustom'> & Partial<Pick<Food, 'brand' | 'liquid'>>

/** A product as a food to save. Not marked as custom: it has a source. */
export function productToFoodInput(product: OffProduct): OffFoodInput {
  const input: OffFoodInput = {
    name: product.name,
    per100: product.per100,
    servings: product.serving ? [product.serving] : [],
    barcode: product.code,
    isCustom: false,
  }
  if (product.brand) input.brand = product.brand
  if (product.liquid) input.liquid = true
  return input
}

/** A product dressed as a food, for showing before it is saved. Its id starts with `off:`. */
export function productAsFood(product: OffProduct, now = 0): Food {
  return { ...productToFoodInput(product), id: `${OFF_ID_PREFIX}${product.code}`, createdAt: now, updatedAt: now }
}

// --- the requests ---------------------------------------------------------------------

/**
 * Why a request gave no answer.
 * - `offline`: the device has no connection.
 * - `timeout`: the service took too long.
 * - `unavailable`: it answered with an error, or with something unreadable.
 */
export type OffErrorKind = 'offline' | 'timeout' | 'unavailable'

export class OffError extends Error {
  readonly kind: OffErrorKind

  constructor(kind: OffErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'OffError'
    this.kind = kind
  }
}

export interface OffRequestOptions {
  /** Cancels the request, for example when the sheet closes. */
  signal?: AbortSignal
  /** Give up after this long. Default 10 seconds. */
  timeoutMs?: number
  /** For tests. */
  fetch?: typeof fetch
  /** For tests. Default: the browser's own idea of being offline. */
  online?: () => boolean
}

export const OFF_TIMEOUT_MS = 10_000

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false
}

/** GET a JSON document, or throw an `OffError`. A cancelled request rejects with the abort error. */
async function getJson(url: string, options: OffRequestOptions, accept404 = false): Promise<unknown> {
  const online = options.online ?? isOnline
  if (!online()) throw new OffError('offline')

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, options.timeoutMs ?? OFF_TIMEOUT_MS)
  const onAbort = () => controller.abort()
  if (options.signal?.aborted) controller.abort()
  options.signal?.addEventListener('abort', onAbort)

  try {
    const response = await (options.fetch ?? fetch)(url, {
      method: 'GET',
      // Nothing but the URL leaves the device.
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (response.status === 404 && accept404) return null
    if (!response.ok) throw new OffError('unavailable', `HTTP ${response.status}`)
    try {
      return await response.json()
    } catch (error) {
      if (controller.signal.aborted) throw error
      // An HTML page where JSON was expected: maintenance, or a gate.
      throw new OffError('unavailable', 'unreadable answer')
    }
  } catch (error) {
    if (error instanceof OffError) throw error
    if (timedOut) throw new OffError('timeout')
    if (options.signal?.aborted) throw error
    throw new OffError(online() ? 'unavailable' : 'offline')
  } finally {
    clearTimeout(timer)
    options.signal?.removeEventListener('abort', onAbort)
  }
}

/** Products matching a name, best match first. May be empty. Throws `OffError`. */
export async function searchProducts(query: string, options: OffRequestOptions = {}): Promise<OffProduct[]> {
  const trimmed = query.trim()
  if (trimmed === '') return []
  return parseSearchResponse(await getJson(searchUrl(trimmed), options), trimmed)
}

/** The product with a barcode, or `null` when Open Food Facts does not have it. Throws `OffError`. */
export async function lookupBarcode(barcode: string, options: OffRequestOptions = {}): Promise<OffProduct | null> {
  const json = await getJson(productUrl(barcode), options, true)
  return json === null ? null : parseProductResponse(json)
}

/** One sentence for the owner about a failed request. */
export function describeOffError(kind: OffErrorKind): { title: string; body: string } {
  if (kind === 'offline') return { title: 'You are offline', body: 'Foods saved on this device still work. Online search needs a connection.' }
  if (kind === 'timeout') return { title: 'Open Food Facts is slow to answer', body: 'Nothing came back in ten seconds. Try again, or add the food yourself.' }
  return { title: 'Open Food Facts is not answering', body: 'The service returned an error. Try again in a moment, or add the food yourself.' }
}
