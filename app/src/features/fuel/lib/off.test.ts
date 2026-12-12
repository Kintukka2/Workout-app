import { describe, expect, it, vi } from 'vitest'
import { barcodeVariants, cleanBarcode, hasValidCheckDigit, isBarcodeLength, looksLikeBarcode } from './barcode'
import {
  describeOffError,
  lookupBarcode,
  OffError,
  parseProduct,
  parseProductResponse,
  parseSearchResponse,
  productAsFood,
  productToFoodInput,
  productUrl,
  searchProducts,
  searchUrl,
} from './off'
import { emptyCache, offCache, searchKey, withProduct, withSearch } from './offCache'

/** A hit in the shape the search endpoint returns. Synthetic values. */
const searchHit = {
  code: '4000000000013',
  brands: ['xx:nordic-dairy'],
  quantity: '500 g',
  serving_quantity: 150,
  serving_quantity_unit: 'g',
  serving_size: '1 pot (150 g)',
  nutriments: {
    'energy-kcal_100g': 62.4,
    'energy-kj_100g': 261,
    fat_100g: 0.2,
    'saturated-fat_100g': 0.1,
    carbohydrates_100g: 4.04,
    sugars_100g: 4,
    proteins_100g: 11,
    fiber_100g: 0,
    salt_100g: 0.123,
  },
  product_name: 'Skyr natural',
  product_name_en: 'Skyr natural',
  generic_name: '',
  _score: 12.2,
}

/** An answer in the shape the product endpoint returns. Synthetic values. */
const productAnswer = {
  code: '4000000000020',
  product: {
    brands: 'Hazel & Co, Hazel',
    code: '4000000000020',
    generic_name: '',
    nutriments: { 'energy-kj_100g': 2255, proteins_100g: '6,3', carbohydrates_100g: 57.5, fat_100g: 30.9 },
    product_name: 'Hazelnut spread',
    quantity: '400 g',
  },
  status: 1,
  status_verbose: 'product found',
}

describe('reading products', () => {
  it('reads a search hit', () => {
    expect(parseProduct(searchHit)).toEqual({
      code: '4000000000013',
      name: 'Skyr natural',
      brand: 'Nordic Dairy',
      quantity: '500 g',
      per100: { kcal: 62, proteinG: 11, carbsG: 4, fatG: 0.2, fiberG: 0, sugarG: 4, saturatedFatG: 0.1, saltG: 0.12 },
      serving: { label: '1 pot', grams: 150 },
    })
  })

  it('reads a product answer, converting kilojoules and numeric strings', () => {
    const product = parseProductResponse(productAnswer)
    expect(product).toMatchObject({ code: '4000000000020', name: 'Hazelnut spread', brand: 'Hazel & Co', quantity: '400 g' })
    expect(product?.per100).toEqual({ kcal: 539, proteinG: 6.3, carbsG: 57.5, fatG: 30.9 })
    expect(product?.serving).toBeUndefined()
  })

  it('reads an unknown barcode as not found', () => {
    expect(parseProductResponse({ code: '00000017', status: 0, status_verbose: 'no code or invalid code' })).toBeNull()
    expect(parseProductResponse('<!DOCTYPE html>')).toBeNull()
  })

  it('prefers the name that mentions what was searched for', () => {
    const hit = { ...searchHit, product_name: 'Compote', product_name_en: 'Skyr pur', generic_name: 'Skyr pur' }
    expect(parseProduct(hit, 'skyr')?.name).toBe('Skyr pur')
    expect(parseProduct(hit)?.name).toBe('Compote')
  })

  it('works out energy from the macros when none is given', () => {
    const product = parseProduct({ code: '4000000000037', product_name: 'Oat bar', nutriments: { proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 10 } })
    expect(product?.per100.kcal).toBe(370)
  })

  it('skips products it cannot use', () => {
    expect(parseProduct({ ...searchHit, product_name: '', product_name_en: '', generic_name: '' })).toBeUndefined()
    expect(parseProduct({ ...searchHit, code: '' })).toBeUndefined()
    expect(parseProduct({ ...searchHit, nutriments: {} })).toBeUndefined()
    expect(parseProduct({ ...searchHit, nutriments: { 'energy-kcal_100g': 5390, proteins_100g: 6 } })).toBeUndefined()
    expect(parseProduct(null)).toBeUndefined()
  })

  it('recognises drinks and plain serving sizes', () => {
    const drink = parseProduct({
      code: '4000000000044',
      product_name: 'Oat drink',
      brands: 'OATLY',
      quantity: '1 l',
      serving_size: '250 ml',
      serving_quantity: 250,
      serving_quantity_unit: 'ml',
      nutriments: { 'energy-kcal_100g': 46, proteins_100g: 1, carbohydrates_100g: 6.7, fat_100g: 1.5 },
    })
    expect(drink).toMatchObject({ liquid: true, brand: 'Oatly', serving: { label: '1 serving', grams: 250 } })
    // A "serving" of exactly 100 g says nothing the app does not already offer.
    expect(parseProduct({ ...searchHit, serving_size: '100 g', serving_quantity: 100 })?.serving).toBeUndefined()
  })

  it('lists the usable hits once each, in order', () => {
    const json = { hits: [searchHit, { ...searchHit }, { code: '1', product_name: 'No table' }, { ...searchHit, code: '4000000000051', product_name: 'Skyr vanilla' }], count: 4 }
    expect(parseSearchResponse(json, 'skyr').map((p) => p.name)).toEqual(['Skyr natural', 'Skyr vanilla'])
    expect(parseSearchResponse({ hits: [] })).toEqual([])
    expect(parseSearchResponse(undefined)).toEqual([])
  })

  it('turns a product into a food', () => {
    const product = parseProduct(searchHit)!
    expect(productToFoodInput(product)).toEqual({
      name: 'Skyr natural',
      brand: 'Nordic Dairy',
      barcode: '4000000000013',
      per100: product.per100,
      servings: [{ label: '1 pot', grams: 150 }],
      isCustom: false,
    })
    expect(productAsFood(product).id).toBe('off:4000000000013')
  })
})

describe('requests', () => {
  const ok = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })

  it('sends only the query, without cookies or a referrer', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => ok({ hits: [searchHit] }))
    const products = await searchProducts('  Skyr  natural ', { fetch: fetchMock as unknown as typeof fetch })
    expect(products).toHaveLength(1)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const parsed = new URL(url)
    expect(parsed.origin + parsed.pathname).toBe('https://search.openfoodfacts.org/search')
    expect([...parsed.searchParams.keys()].sort()).toEqual(['fields', 'page_size', 'q'])
    expect(parsed.searchParams.get('q')).toBe('Skyr  natural')
    expect(init.credentials).toBe('omit')
    expect(init.referrerPolicy).toBe('no-referrer')
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
  })

  it('builds the two URLs', () => {
    expect(searchUrl('rye bread')).toMatch(/^https:\/\/search\.openfoodfacts\.org\/search\?q=rye\+bread&page_size=24&fields=code/)
    expect(productUrl('4000000000020')).toMatch(/^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/4000000000020\.json\?fields=code/)
  })

  it('does not ask the network for an empty query', async () => {
    const fetchMock = vi.fn()
    expect(await searchProducts('   ', { fetch: fetchMock as unknown as typeof fetch })).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('looks up a barcode', async () => {
    const found = await lookupBarcode('4000000000020', { fetch: (async () => ok(productAnswer)) as typeof fetch })
    expect(found?.name).toBe('Hazelnut spread')
    const unknown = await lookupBarcode('4000000000068', { fetch: (async () => ok({ code: '4000000000068', status: 0 })) as typeof fetch })
    expect(unknown).toBeNull()
    const missing = await lookupBarcode('4000000000068', { fetch: (async () => ok('not found', 404)) as typeof fetch })
    expect(missing).toBeNull()
  })

  it('says so when the device is offline, without trying', async () => {
    const fetchMock = vi.fn()
    await expect(searchProducts('skyr', { fetch: fetchMock as unknown as typeof fetch, online: () => false })).rejects.toMatchObject({ kind: 'offline' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a failed connection', async () => {
    const failing = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch
    await expect(searchProducts('skyr', { fetch: failing, online: () => true })).rejects.toMatchObject({ kind: 'unavailable' })
  })

  it('reports an error status and an unreadable answer', async () => {
    await expect(searchProducts('skyr', { fetch: (async () => ok('<html>busy</html>', 503)) as typeof fetch })).rejects.toMatchObject({ kind: 'unavailable' })
    await expect(searchProducts('skyr', { fetch: (async () => ok('<html>sign in</html>')) as typeof fetch })).rejects.toMatchObject({ kind: 'unavailable' })
  })

  it('gives up on a slow answer', async () => {
    const slow = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })) as unknown as typeof fetch
    await expect(searchProducts('skyr', { fetch: slow, timeoutMs: 20 })).rejects.toMatchObject({ kind: 'timeout' })
  })

  it('lets the caller cancel', async () => {
    const controller = new AbortController()
    const pending = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })) as unknown as typeof fetch
    const request = searchProducts('skyr', { fetch: pending, signal: controller.signal })
    controller.abort()
    await expect(request).rejects.not.toBeInstanceOf(OffError)
  })

  it('has words for every failure', () => {
    for (const kind of ['offline', 'timeout', 'unavailable'] as const) {
      const { title, body } = describeOffError(kind)
      expect(title.length).toBeGreaterThan(5)
      expect(body).not.toContain('!')
    }
  })
})

describe('barcodes', () => {
  it('cleans what was typed', () => {
    expect(cleanBarcode(' 4 000000-000013 ')).toBe('4000000000013')
    expect(isBarcodeLength('4000000000013')).toBe(true)
    expect(isBarcodeLength('40000')).toBe(false)
    expect(looksLikeBarcode('4000000 000013')).toBe(true)
    expect(looksLikeBarcode('skyr 4000000000013')).toBe(false)
    expect(looksLikeBarcode('12345')).toBe(false)
  })

  it('checks the check digit', () => {
    expect(hasValidCheckDigit('4000000000013')).toBe(true)
    expect(hasValidCheckDigit('4000000000014')).toBe(false)
    expect(hasValidCheckDigit('036000291452')).toBe(true) // UPC-A
    expect(hasValidCheckDigit('96385074')).toBe(true) // EAN-8
    expect(hasValidCheckDigit('1234')).toBe(false)
  })

  it('knows a UPC-A is an EAN-13 with a leading zero', () => {
    expect(barcodeVariants('036000291452')).toEqual(['036000291452', '0036000291452'])
    expect(barcodeVariants('0036000291452')).toEqual(['0036000291452', '036000291452'])
    expect(barcodeVariants('4000000000013')).toEqual(['4000000000013'])
  })
})

describe('the cache', () => {
  const product = parseProduct(searchHit)!

  it('keys searches without regard to case or spacing', () => {
    expect(searchKey('  Skyr   Natural ')).toBe('skyr natural')
  })

  it('remembers a search and its products', () => {
    const cache = withSearch(emptyCache(), 'Skyr', [product], 1000)
    expect(cache.searches.skyr).toEqual({ ts: 1000, products: [product] })
    expect(cache.products[product.code]).toEqual({ ts: 1000, product })
  })

  it('keeps only the newest searches', () => {
    let cache = emptyCache()
    for (let i = 0; i < 35; i++) cache = withSearch(cache, `query ${i}`, [], i)
    expect(Object.keys(cache.searches)).toHaveLength(30)
    expect(cache.searches['query 0']).toBeUndefined()
    expect(cache.searches['query 34']).toBeDefined()
  })

  it('remembers that a barcode was not found', () => {
    expect(withProduct(emptyCache(), '4000000000068', null, 5).products['4000000000068']).toEqual({ ts: 5, product: null })
  })

  it('stores answers on the device and ages them', async () => {
    await offCache.clear()
    expect(await offCache.search('skyr')).toBeUndefined()

    await offCache.putSearch('Skyr', [product], 1_000)
    const fresh = await offCache.search(' skyr ', 2_000)
    expect(fresh).toMatchObject({ ts: 1_000, fresh: true })
    expect(fresh?.value).toEqual([product])
    expect((await offCache.search('skyr', 1_000 + 25 * 3_600_000))?.fresh).toBe(false)

    // A search also teaches the cache the barcodes it returned.
    expect((await offCache.product(product.code, 2_000))?.value).toEqual(product)

    await offCache.putProduct('4000000000068', null, 1_000)
    expect(await offCache.product('4000000000068', 2_000)).toMatchObject({ value: null, fresh: true })
    expect((await offCache.product('4000000000068', 1_000 + 25 * 3_600_000))?.fresh).toBe(false)

    await offCache.clear()
    expect(await offCache.product(product.code)).toBeUndefined()
  })
})
