import { afterEach, describe, expect, it, vi } from 'vitest'
import { openBlob, saveBlob, savesToDocuments, shareSavedFile } from './files'
import { isNative, nativeDeleteFile, nativeListFiles, nativeSaveFile } from './native'

type Call = { plugin: string; method: string; options: Record<string, unknown> }

/** A stand-in for the bridge Capacitor injects into the Android WebView. */
function installBridge(handler: (call: Call) => unknown = () => ({})) {
  const calls: Call[] = []
  ;(globalThis as { Capacitor?: unknown }).Capacitor = {
    isNativePlatform: () => true,
    nativePromise: (plugin: string, method: string, options: Record<string, unknown> = {}) => {
      const call = { plugin, method, options }
      calls.push(call)
      try {
        return Promise.resolve(handler(call))
      } catch (error) {
        return Promise.reject(error)
      }
    },
    addListener: () => ({ remove: () => Promise.resolve() }),
  }
  return calls
}

afterEach(() => {
  delete (globalThis as { Capacitor?: unknown }).Capacitor
  vi.restoreAllMocks()
})

const json = new Blob(['{"app":"soma"}'], { type: 'application/json' })

describe('in a browser', () => {
  it('is not native and saves through a download link', async () => {
    expect(isNative()).toBe(false)
    expect(savesToDocuments()).toBe(false)
    const createObjectURL = vi.fn(() => 'blob:mock')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const clicked: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this)
    })

    const saved = await saveBlob(json, 'soma-backup-2026-12-12.json')
    expect(saved).toEqual({ location: 'Downloads' })
    expect(clicked).toHaveLength(1)
    expect(clicked[0]?.download).toBe('soma-backup-2026-12-12.json')
    expect(await shareSavedFile(saved, 'SOMA backup')).toBe(false)

    await openBlob(json, 'report.pdf')
    expect(clicked[1]?.target).toBe('_blank')
    // Both links are removed again.
    expect(document.querySelectorAll('a')).toHaveLength(0)
  })

  it('refuses the native calls', async () => {
    await expect(nativeSaveFile('a.json', json)).rejects.toThrow()
    expect(await nativeListFiles('auto')).toEqual([])
  })
})

describe('in the Android package', () => {
  it('writes an export to Documents/SOMA as base64', async () => {
    const calls = installBridge(() => ({ uri: 'file:///storage/emulated/0/Documents/SOMA/soma-backup.json' }))
    expect(isNative()).toBe(true)
    expect(savesToDocuments()).toBe(true)

    const saved = await saveBlob(json, 'soma-backup.json')
    expect(saved.location).toBe('Documents/SOMA/soma-backup.json')
    expect(saved.uri).toMatch(/^file:/)
    expect(calls).toEqual([
      {
        plugin: 'Filesystem',
        method: 'writeFile',
        options: { path: 'SOMA/soma-backup.json', data: btoa('{"app":"soma"}'), directory: 'DOCUMENTS', recursive: true },
      },
    ])
  })

  it('puts automatic backups in their own folder', async () => {
    const calls = installBridge(() => ({ uri: 'file:///x' }))
    await nativeSaveFile('soma-auto-2026-12-12.json', json, 'auto')
    expect(calls[0]?.options.path).toBe('SOMA/auto/soma-auto-2026-12-12.json')
  })

  it('falls back to the app cache when the shared folder refuses', async () => {
    const calls = installBridge((call) => {
      if (call.options.directory === 'DOCUMENTS') throw new Error('denied')
      return { uri: 'file:///data/user/0/app.soma.personal/cache/soma-backup.json' }
    })
    const saved = await saveBlob(json, 'soma-backup.json')
    expect(saved.location).toBe('the app cache')
    expect(calls.map((call) => call.options.directory)).toEqual(['DOCUMENTS', 'CACHE'])
  })

  it('hands a saved file to the share sheet', async () => {
    const calls = installBridge(() => ({ uri: 'file:///x/soma-backup.json' }))
    const saved = await saveBlob(json, 'soma-backup.json')
    expect(await shareSavedFile(saved, 'SOMA backup')).toBe(true)
    expect(calls[1]).toEqual({
      plugin: 'Share',
      method: 'share',
      options: { title: 'SOMA backup', files: ['file:///x/soma-backup.json'], dialogTitle: 'SOMA backup' },
    })
  })

  it('reports a dismissed share sheet', async () => {
    installBridge((call) => {
      if (call.plugin === 'Share') throw new Error('Share canceled')
      return { uri: 'file:///x' }
    })
    const saved = await saveBlob(json, 'a.json')
    expect(await shareSavedFile(saved, 'x')).toBe(false)
  })

  it('opens a stored document through the share sheet', async () => {
    const calls = installBridge(() => ({ uri: 'file:///x/originals/scan.pdf' }))
    await openBlob(new Blob(['%PDF'], { type: 'application/pdf' }), 'scan.pdf')
    expect(calls.map((call) => `${call.plugin}.${call.method}`)).toEqual(['Filesystem.writeFile', 'Share.share'])
    expect(calls[0]?.options.path).toBe('SOMA/originals/scan.pdf')
  })

  it('lists files oldest first and deletes by name', async () => {
    const calls = installBridge((call) =>
      call.method === 'readdir'
        ? {
            files: [
              { name: 'soma-auto-2026-12-11.json', type: 'file', size: 10, mtime: 200 },
              { name: 'older', type: 'directory', size: 0, mtime: 50 },
              { name: 'soma-auto-2026-12-10.json', type: 'file', size: 9, mtime: 100 },
            ],
          }
        : {},
    )
    expect((await nativeListFiles('auto')).map((file) => file.name)).toEqual(['soma-auto-2026-12-10.json', 'soma-auto-2026-12-11.json'])
    await nativeDeleteFile('auto/soma-auto-2026-12-10.json')
    expect(calls[1]).toEqual({
      plugin: 'Filesystem',
      method: 'deleteFile',
      options: { path: 'SOMA/auto/soma-auto-2026-12-10.json', directory: 'DOCUMENTS' },
    })
  })
})
