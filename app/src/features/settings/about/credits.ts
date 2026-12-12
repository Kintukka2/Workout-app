/**
 * Credits and licences shown on the About screen.
 *
 * `EXERCISE_CREDITS` follows `public/media/ATTRIBUTION.md`: the RepDB line is
 * a condition of its licence and must stay visible to users. `LIBRARIES`
 * lists the main open-source packages the app is built from; the licence of
 * each is checked against the installed package in `credits.test.ts`.
 */

/** The credit line that RepDB's licence requires to stay visible. Do not reword. */
export const REPDB_CREDIT = 'Exercise data by RepDB (repdb.co)'

export interface Credit {
  name: string
  /** What it contributed. */
  role: string
  /** Licence or terms, as its source states them. */
  licence: string
  url?: string
  /** A sentence of detail under the role. */
  note?: string
}

export const EXERCISE_CREDITS: readonly Credit[] = [
  {
    name: 'RepDB',
    role: 'Exercise illustrations, instructions and tips',
    licence: 'RepDB Free Tier License v1.0',
    url: 'https://repdb.co',
    note: '© 2026 Sergei Argutin (RepDB). Illustrations resized and re-encoded as WebP. Licensed for use inside applications only. Provided as is; exercise content is informational and not medical advice.',
  },
  {
    name: 'free-exercise-db',
    role: 'Exercise photographs, in builds that include them',
    licence: 'Unlicense',
    url: 'https://github.com/yuhonas/free-exercise-db',
    note: 'The default build contains none. Credited as a courtesy.',
  },
  {
    name: 'SOMA',
    role: 'Exercise names, aliases, muscle and equipment mapping',
    licence: 'Written for this project',
    note: 'Also the instructions and tips of exercises that no source covered.',
  },
  {
    name: 'react-body-highlighter',
    role: 'Outline of the body map',
    licence: 'MIT',
    url: 'https://github.com/GV79/react-body-highlighter',
    note: 'The muscle polygons were remapped to the 20 muscles SOMA tracks.',
  },
]

export const TYPE_CREDITS: readonly Credit[] = [
  { name: 'Inter', role: 'Interface text', licence: 'OFL-1.1', url: 'https://fontsource.org/fonts/inter' },
  { name: 'Barlow Condensed', role: 'Numerals and headings', licence: 'OFL-1.1', url: 'https://fontsource.org/fonts/barlow-condensed' },
  { name: 'JetBrains Mono', role: 'Labels, units and ticks', licence: 'OFL-1.1', url: 'https://fontsource.org/fonts/jetbrains-mono' },
  { name: 'Doto', role: 'Dot-matrix numerals', licence: 'OFL-1.1', url: 'https://fontsource.org/fonts/doto' },
  { name: 'Lucide', role: 'Icons', licence: 'ISC', url: 'https://lucide.dev' },
]

export interface Library {
  /** Display name. */
  name: string
  /** npm package the licence was read from. */
  pkg: string
  licence: string
  /** What the app uses it for. */
  use: string
}

export const LIBRARIES: readonly Library[] = [
  { name: 'React', pkg: 'react', licence: 'MIT', use: 'Interface' },
  { name: 'React Router', pkg: 'react-router', licence: 'MIT', use: 'Navigation' },
  { name: 'Dexie', pkg: 'dexie', licence: 'Apache-2.0', use: 'On-device database' },
  { name: 'Zustand', pkg: 'zustand', licence: 'MIT', use: 'Workout in progress' },
  { name: 'Zod', pkg: 'zod', licence: 'MIT', use: 'Backup validation' },
  { name: 'Papa Parse', pkg: 'papaparse', licence: 'MIT', use: 'CSV import and export' },
  { name: 'PDF.js', pkg: 'pdfjs-dist', licence: 'Apache-2.0', use: 'Reading scan and lab reports' },
  { name: 'MiniSearch', pkg: 'minisearch', licence: 'MIT', use: 'Exercise search' },
  { name: 'date-fns', pkg: 'date-fns', licence: 'MIT', use: 'Dates' },
  { name: 'Tailwind CSS', pkg: 'tailwindcss', licence: 'MIT', use: 'Styling' },
  { name: 'Radix Primitives', pkg: '@radix-ui/react-dialog', licence: 'MIT', use: 'Accessible controls' },
  { name: 'Vaul', pkg: 'vaul', licence: 'MIT', use: 'Bottom sheets' },
  { name: 'Sonner', pkg: 'sonner', licence: 'MIT', use: 'Toasts' },
  { name: 'Motion', pkg: 'motion', licence: 'MIT', use: 'Animation' },
  { name: 'NumberFlow', pkg: '@number-flow/react', licence: 'MIT', use: 'Rolling numbers' },
  { name: 'dnd kit', pkg: '@dnd-kit/core', licence: 'MIT', use: 'Drag to reorder' },
  { name: 'TanStack Virtual', pkg: '@tanstack/react-virtual', licence: 'MIT', use: 'Long lists' },
  { name: 'D3 scale and shape', pkg: 'd3-scale', licence: 'ISC', use: 'Charts' },
  { name: 'three.js', pkg: 'three', licence: 'MIT', use: '3D body view' },
  { name: 'React Three Fiber', pkg: '@react-three/fiber', licence: 'MIT', use: '3D body view' },
  { name: 'canvas-confetti', pkg: 'canvas-confetti', licence: 'ISC', use: 'Record celebration' },
  { name: 'fflate', pkg: 'fflate', licence: 'MIT', use: 'Compression' },
  { name: 'Vite', pkg: 'vite', licence: 'MIT', use: 'Build' },
  { name: 'Vite PWA', pkg: 'vite-plugin-pwa', licence: 'MIT', use: 'Offline and install' },
  { name: 'TypeScript', pkg: 'typescript', licence: 'Apache-2.0', use: 'Language' },
]

/** Licences in use, most common first, for the summary line. */
export function licenceSummary(libraries: readonly Library[] = LIBRARIES): { licence: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const library of libraries) counts.set(library.licence, (counts.get(library.licence) ?? 0) + 1)
  return [...counts].map(([licence, count]) => ({ licence, count })).sort((a, b) => b.count - a.count || a.licence.localeCompare(b.licence))
}
