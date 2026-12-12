/**
 * Builds the live preview into `dist-preview/`:
 *
 *   index.html   the host page: a phone-sized frame and a short note (preview/index.html)
 *   app.html     the app itself, started on sample data (src/preview.tsx)
 *   assets/      code, styles, fonts
 *   media/       exercise pictures
 *
 *   node scripts/build-preview.mjs
 *
 * The result is plain static files with relative paths. It needs no server
 * features and no service worker, so it can be opened from any folder of any
 * static host, or inside a sandboxed frame.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = root + 'dist-preview/'

if (!existsSync(root + 'src/data/library/exercises.json')) {
  console.error('The exercise library is missing. Run: node scripts/build-exercise-library.mjs')
  process.exit(1)
}

execFileSync('npx', ['vite', 'build', '--config', 'vite.preview.config.ts'], { cwd: root, stdio: 'inherit' })

copyFileSync(root + 'preview/index.html', out + 'index.html')
// Hosting leftovers from public/ that mean nothing here.
for (const name of ['_headers', 'robots.txt']) rmSync(out + name, { force: true })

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
console.log(`\nPreview written to dist-preview/: ${files} files, ${(bytes / 1048576).toFixed(1)} MB`)
