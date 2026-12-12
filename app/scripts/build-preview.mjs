/**
 * Builds the live preview into `dist-preview/`:
 *
 *   index.html         the host page: a phone-sized frame and a short note (preview/index.html)
 *   app.html           loads the app; checks for a database first (preview/app.html)
 *   assets/app.js      the whole app as one script, started on sample data (src/preview.tsx)
 *   assets/app.css     its stylesheet, plus the fonts and the PDF worker beside it
 *   assets/fake-idb.js in-memory database for frames that have none
 *   media.json         every exercise picture, base64, one record per line
 *
 *   node scripts/build-preview.mjs
 *
 * The result is a handful of static files with relative paths. It needs no
 * server features and no service worker, so it can be opened from any folder
 * of any static host, or inside a sandboxed frame.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = root + 'dist-preview/'
const media = root + 'public/media/ex/'

if (!existsSync(root + 'src/data/library/exercises.json')) {
  console.error('The exercise library is missing. Run: node scripts/build-exercise-library.mjs')
  process.exit(1)
}

// 1. The app as one script.
execFileSync('npx', ['vite', 'build', '--config', 'vite.preview.config.ts'], { cwd: root, stdio: 'inherit' })

// 2. The database stand-in as a classic script of its own.
await build({
  root,
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    outDir: out + 'assets',
    emptyOutDir: false,
    lib: { entry: root + 'src/preview/fake-idb.ts', formats: ['iife'], name: 'SomaFakeIdb', fileName: () => 'fake-idb.js' },
  },
})

// 3. The two pages.
copyFileSync(root + 'preview/index.html', out + 'index.html')
copyFileSync(root + 'preview/app.html', out + 'app.html')

// 4. The pictures, packed: one JSON array, a record per line.
const parts = []
for (const name of existsSync(media) ? readdirSync(media).filter((file) => file.endsWith('.webp')).sort() : []) {
  parts.push(JSON.stringify({ p: `/media/ex/${name}`, d: readFileSync(media + name).toString('base64') }))
}
writeFileSync(out + 'media.json', `[\n${parts.join(',\n')}\n]\n`)

for (const required of ['assets/app.js', 'assets/app.css', 'assets/fake-idb.js', 'app.html', 'index.html']) {
  if (!existsSync(out + required)) {
    console.error(`The preview build did not produce ${required}.`)
    process.exit(1)
  }
}

let files = 0
let bytes = 0
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = dir + entry.name
    if (entry.isDirectory()) walk(path + '/')
    else {
      files += 1
      bytes += statSync(path).size
    }
  }
}
walk(out)
console.log(`\nPreview written to dist-preview/: ${files} files, ${(bytes / 1048576).toFixed(1)} MB, ${parts.length} pictures packed`)
