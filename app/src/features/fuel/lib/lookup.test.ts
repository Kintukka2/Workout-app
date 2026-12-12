import { beforeEach, describe, expect, it, vi } from 'vitest'
import { foodsRepo } from '@/data/repos'
import { resetDb } from '@/test/db'
import { resolveBarcode, searchOnline } from './lookup'
import { offCache, SEARCH_FRESH_MS } from './offCache'

const hit = {
  code: '4000000000013',
  product_name: 'Skyr natural',
  nutriments: { 'energy-kcal_100g': 62, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
}

const answering = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))
const failing = () =>
  vi.fn(async () => {
    throw new TypeError('Failed to fetch')
  })
const asFetch = (mock: unknown) => mock as typeof fetch

describe('searchOnline', () => {
  beforeEach(async () => {
    await resetDb()
    await offCache.clear()
  })

  it('asks once, then answers from the device', async () => {
    const fetchMock = answering({ hits: [hit] })
    const first = await searchOnline('skyr', { fetch: asFetch(fetchMock) })
    expect(first.products.map((p) => p.name)).toEqual(['Skyr natural'])
    expect(first.savedAt).toBeUndefined()

    const second = await searchOnline('Skyr ', { fetch: asFetch(fetchMock) })
    expect(second.products).toEqual(first.products)
    expect(second.savedAt).toBeTypeOf('number')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('falls back to an old answer when the service cannot be reached', async () => {
    await searchOnline('skyr', { fetch: asFetch(answering({ hits: [hit] })) })
    // Age the saved answer past a day.
    const saved = await offCache.search('skyr')
    await offCache.putSearch('skyr', saved!.value, Date.now() - SEARCH_FRESH_MS - 1000)

    const offline = await searchOnline('skyr', { fetch: asFetch(failing()), online: () => false })
    expect(offline.products).toHaveLength(1)
    expect(offline.failure).toBe('offline')
    expect(offline.savedAt).toBeLessThan(Date.now() - SEARCH_FRESH_MS)
  })

  it('fails when there is nothing saved either', async () => {
    await expect(searchOnline('skyr', { fetch: asFetch(failing()), online: () => true })).rejects.toMatchObject({ kind: 'unavailable' })
  })

  it('remembers an empty answer too', async () => {
    const fetchMock = answering({ hits: [] })
    expect((await searchOnline('zzzz', { fetch: asFetch(fetchMock) })).products).toEqual([])
    expect((await searchOnline('zzzz', { fetch: asFetch(fetchMock) })).products).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('resolveBarcode', () => {
  beforeEach(async () => {
    await resetDb()
    await offCache.clear()
  })

  it('finds a food on the device without touching the network', async () => {
    const food = await foodsRepo.create({ name: 'Rye bread', per100: { kcal: 259, proteinG: 8.5, carbsG: 48, fatG: 3.3 }, barcode: '4000000000013' })
    const fetchMock = failing()
    expect(await resolveBarcode('4000000000013', { fetch: asFetch(fetchMock), online: () => false })).toEqual({ kind: 'food', food })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks Open Food Facts once and remembers the answer', async () => {
    const fetchMock = answering({ code: hit.code, status: 1, product: hit })
    const first = await resolveBarcode(hit.code, { fetch: asFetch(fetchMock) })
    expect(first).toMatchObject({ kind: 'product', product: { name: 'Skyr natural' } })
    const second = await resolveBarcode(hit.code, { fetch: asFetch(failing()), online: () => false })
    expect(second).toMatchObject({ kind: 'product', product: { name: 'Skyr natural' } })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reports an unknown barcode, and remembers that for a day', async () => {
    const fetchMock = answering({ code: '4000000000068', status: 0 })
    expect(await resolveBarcode('4000000000068', { fetch: asFetch(fetchMock) })).toEqual({ kind: 'missing' })
    expect(await resolveBarcode('4000000000068', { fetch: asFetch(fetchMock) })).toEqual({ kind: 'missing' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('says why when nothing is saved and the service cannot be reached', async () => {
    expect(await resolveBarcode('4000000000068', { fetch: asFetch(failing()), online: () => false })).toEqual({ kind: 'error', error: 'offline' })
    const slow = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })) as unknown as typeof fetch
    expect(await resolveBarcode('4000000000068', { fetch: slow, timeoutMs: 20 })).toEqual({ kind: 'error', error: 'timeout' })
  })
})
