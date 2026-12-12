import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadBlob, formatBytes, shareableFile, shareBlob, workoutsCsvFileName } from './files'

const json = new Blob(['{"app":"soma"}'], { type: 'application/json' })
const csv = new Blob(['Date,Workout Name\n'], { type: 'text/csv' })

/** A share sheet like Chrome's: it takes text files and refuses JSON. */
function stubShare(share: (data: ShareData) => Promise<void> = async () => undefined) {
  const canShare = vi.fn((data?: ShareData) => (data?.files ?? []).every((file) => file.type.startsWith('text/')))
  const shareSpy = vi.fn(share)
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { canShare, share: shareSpy }))
  return { canShare, share: shareSpy }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('formatBytes', () => {
  it('reads in the largest unit that keeps it above one', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(900)).toBe('900 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(73_700)).toBe('72 KB')
    expect(formatBytes(3_512_000)).toBe('3.35 MB')
    expect(formatBytes(10 * 1024 ** 3)).toBe('10 GB')
  })

  it('shows a dash for a missing value', () => {
    expect(formatBytes(undefined)).toBe('–')
    expect(formatBytes(Number.NaN)).toBe('–')
  })
})

describe('sharing', () => {
  it('is not offered where there is no share sheet', async () => {
    expect(shareableFile(csv, 'soma-workouts-2026-12-12.csv')).toBeUndefined()
    expect(await shareBlob(csv, 'soma-workouts-2026-12-12.csv', 'SOMA workouts')).toEqual({ status: 'unsupported' })
  })

  it('shares a CSV as it is', async () => {
    const { share } = stubShare()
    const outcome = await shareBlob(csv, 'soma-workouts-2026-12-12.csv', 'SOMA workouts')
    expect(outcome).toEqual({ status: 'shared', fileName: 'soma-workouts-2026-12-12.csv' })
    const shared = share.mock.calls[0]?.[0]
    expect(shared?.title).toBe('SOMA workouts')
    expect(shared?.files?.[0]?.type).toBe('text/csv')
  })

  it('shares a backup as a text file where JSON is refused, with the same content', async () => {
    const { share } = stubShare()
    const file = shareableFile(json, 'soma-backup-2026-12-12.json')
    expect(file?.name).toBe('soma-backup-2026-12-12.txt')
    expect(file?.type).toBe('text/plain')
    expect(file?.size).toBe(json.size)
    const outcome = await shareBlob(json, 'soma-backup-2026-12-12.json', 'SOMA backup')
    expect(outcome).toEqual({ status: 'shared', fileName: 'soma-backup-2026-12-12.txt' })
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('tells a dismissed share sheet from a failure', async () => {
    stubShare(async () => {
      throw new DOMException('Share canceled', 'AbortError')
    })
    expect(await shareBlob(csv, 'a.csv', 'x')).toEqual({ status: 'cancelled' })
    stubShare(async () => {
      throw new DOMException('Permission denied', 'NotAllowedError')
    })
    expect(await shareBlob(csv, 'a.csv', 'x')).toEqual({ status: 'unsupported' })
  })
})

describe('downloadBlob', () => {
  it('clicks a link that downloads the file under its name, and cleans up', () => {
    const createObjectURL = vi.fn(() => 'blob:soma/1')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
    let clicked: HTMLAnchorElement | undefined
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked = this
    })
    downloadBlob(json, 'soma-backup-2026-12-12.json')
    expect(click).toHaveBeenCalledTimes(1)
    expect(clicked?.download).toBe('soma-backup-2026-12-12.json')
    expect(clicked?.getAttribute('href')).toBe('blob:soma/1')
    expect(document.querySelector('a[download]')).toBeNull()
  })
})

describe('file names', () => {
  it('dates the CSV export', () => {
    expect(workoutsCsvFileName('2026-12-12')).toBe('soma-workouts-2026-12-12.csv')
  })
})
