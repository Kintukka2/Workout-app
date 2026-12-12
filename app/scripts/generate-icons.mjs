/**
 * Renders the app icon set from the SOMA mark.
 *
 *   node scripts/generate-icons.mjs
 *
 * Writes `public/favicon.svg` and the PNGs in `public/icons/` that the web
 * manifest (vite.config.ts) and index.html refer to. Re-run after changing
 * the mark; commit the output.
 *
 * The mark is an S drawn as two open arcs with round caps, the same stroke as
 * the rings and gauges in the app. Its path is also in `src/ui/Logo.tsx`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
const iconsDir = publicDir + 'icons/'
mkdirSync(iconsDir, { recursive: true })

const LIME = '#C8FF2E'
const BLACK = '#000000'

/** The mark, in a 48x48 box. */
const MARK = 'M30.8 13.33A7.5 7.5 0 1 0 24 24a7.5 7.5 0 1 1-6.8 10.67'

/** Glyphs for the manifest shortcuts, drawn in the same 48 box and stroke language. */
const GLYPHS = {
  // A barbell.
  workout: 'M15 24h18M11.5 16.5v15M36.5 16.5v15M7 20.5v7M41 20.5v7',
  // A dial with its needle.
  weight: 'M11 33a15 15 0 1 1 26 0M24 26l6-7',
  // A flame.
  food: 'M24 8.5c5.5 5.5 9.5 10 9.5 16.5a9.5 9.5 0 0 1-19 0c0-3.6 1.6-6 3.6-8.4.8 2.6 1.9 3.9 3 3.9 1-3.6 1.6-7.6 2.9-12z',
}

/**
 * One icon as SVG.
 * @param {object} o
 * @param {number} o.size      canvas size in px
 * @param {number} o.scale     size of the 48-unit glyph box relative to the canvas (1 = fills it)
 * @param {number} o.radius    corner radius of the background as a fraction of the size (0 = full bleed square)
 * @param {string|null} o.background  fill, or null for transparent
 * @param {string} o.color     stroke colour
 * @param {string} o.path      glyph path
 * @param {number} [o.stroke]  stroke width in glyph units
 * @param {boolean} [o.glow]   soft radial light behind the glyph
 */
function icon({ size, scale, radius, background, color, path, stroke = 5, glow = false }) {
  const box = size * scale
  const offset = (size - box) / 2
  const k = box / 48
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="46%" r="55%">
      <stop offset="0" stop-color="${LIME}" stop-opacity="0.22"/>
      <stop offset="0.55" stop-color="${LIME}" stop-opacity="0.06"/>
      <stop offset="1" stop-color="${LIME}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  ${background ? `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${background}"/>` : ''}
  ${glow ? `<rect width="${size}" height="${size}" rx="${size * radius}" fill="url(#glow)"/>` : ''}
  <g transform="translate(${offset} ${offset}) scale(${k})">
    <path d="${path}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`
}

async function png(name, svg) {
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(iconsDir + name)
  return name
}

const written = []

// Favicon: rounded tile, mark a little heavier so it survives 16px.
writeFileSync(
  publicDir + 'favicon.svg',
  icon({ size: 48, scale: 1, radius: 0.24, background: BLACK, color: LIME, path: MARK, stroke: 5.5 }) + '\n',
)
written.push('../favicon.svg')
written.push(await png('favicon-32.png', icon({ size: 32, scale: 1, radius: 0.24, background: BLACK, color: LIME, path: MARK, stroke: 6 })))

// "any": shown as drawn, so it carries its own rounded tile.
for (const size of [192, 512]) {
  written.push(await png(`icon-${size}.png`, icon({ size, scale: 0.86, radius: 0.225, background: BLACK, color: LIME, path: MARK, glow: true })))
}

// "maskable": full bleed; the launcher cuts the shape, so the mark stays inside the central 80%.
for (const size of [192, 512]) {
  written.push(await png(`maskable-${size}.png`, icon({ size, scale: 0.66, radius: 0, background: BLACK, color: LIME, path: MARK, glow: true })))
}

// "monochrome": Android themed icons read only the alpha channel.
written.push(await png('monochrome-512.png', icon({ size: 512, scale: 0.66, radius: 0, background: null, color: '#FFFFFF', path: MARK })))

// iOS home screen: full bleed, iOS rounds it.
written.push(await png('apple-touch-icon.png', icon({ size: 180, scale: 0.8, radius: 0, background: BLACK, color: LIME, path: MARK, glow: true })))

// Shortcuts.
for (const [name, path] of Object.entries(GLYPHS)) {
  written.push(await png(`shortcut-${name}.png`, icon({ size: 96, scale: 0.72, radius: 0.5, background: '#111315', color: LIME, path, stroke: 3.4 })))
}

console.log(`Wrote ${written.length} files to public/icons:`)
for (const name of written) console.log('  ' + name)
