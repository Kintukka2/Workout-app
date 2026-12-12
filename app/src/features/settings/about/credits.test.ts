import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { EXERCISE_CREDITS, LIBRARIES, licenceSummary, REPDB_CREDIT, TYPE_CREDITS } from './credits'

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')

function installedLicence(pkg: string): string | undefined {
  const file = path.join(appRoot, 'node_modules', pkg, 'package.json')
  if (!existsSync(file)) return undefined
  return (JSON.parse(readFileSync(file, 'utf8')) as { license?: string }).license
}

describe('open-source licences', () => {
  it('states the licence each installed package declares', () => {
    const wrong = LIBRARIES.filter((library) => installedLicence(library.pkg) !== library.licence).map(
      (library) => `${library.pkg}: listed ${library.licence}, installed ${installedLicence(library.pkg) ?? 'missing'}`,
    )
    expect(wrong).toEqual([])
  })

  it('lists each package once', () => {
    const packages = LIBRARIES.map((library) => library.pkg)
    expect(new Set(packages).size).toBe(packages.length)
  })

  it('summarises licences, most common first', () => {
    const summary = licenceSummary()
    expect(summary[0]?.licence).toBe('MIT')
    expect(summary.reduce((sum, row) => sum + row.count, 0)).toBe(LIBRARIES.length)
  })

  it('states the font licences the installed packages declare', () => {
    const fonts: Record<string, string> = {
      Inter: '@fontsource-variable/inter',
      'Barlow Condensed': '@fontsource/barlow-condensed',
      'JetBrains Mono': '@fontsource-variable/jetbrains-mono',
      Doto: '@fontsource/doto',
      Lucide: 'lucide-react',
    }
    for (const credit of TYPE_CREDITS) {
      expect(installedLicence(fonts[credit.name] as string), credit.name).toBe(credit.licence)
    }
  })
})

describe('exercise credits', () => {
  const attribution = readFileSync(path.join(appRoot, 'public/media/ATTRIBUTION.md'), 'utf8')

  it('carries the credit line the RepDB licence requires', () => {
    expect(REPDB_CREDIT).toBe('Exercise data by RepDB (repdb.co)')
    expect(attribution).toContain('Exercise data by [RepDB](https://repdb.co) (repdb.co)')
  })

  it('names every source the attribution file names', () => {
    const names = EXERCISE_CREDITS.map((credit) => credit.name)
    for (const source of ['RepDB', 'free-exercise-db', 'SOMA']) {
      expect(attribution).toContain(source)
      expect(names).toContain(source)
    }
  })

  it('states the licences the attribution file states', () => {
    const byName = new Map(EXERCISE_CREDITS.map((credit) => [credit.name, credit]))
    expect(attribution).toContain(byName.get('RepDB')?.licence as string)
    expect(attribution).toContain(byName.get('free-exercise-db')?.licence as string)
  })
})
