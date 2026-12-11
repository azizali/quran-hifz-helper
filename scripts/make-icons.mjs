// Generates every app icon and splash screen from the Hifz Helper mark.
// The mark is an open book whose two inner pages form an H.
//
// Usage: node scripts/make-icons.mjs
// Needs macOS (sips) and a Chromium browser for rendering. Set CHROME to its
// binary if it isn't Chrome, Brave or Edge in /Applications.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const at = (...p) => join(root, ...p)

const INK = '#2b2a33'
const PAPER = '#f4f4f6'
const NIGHT = '#17161c'

// Mark geometry in a 1024 box. Its bounding box is x 172–852, y 250–860.
const MARK_W = 680
const MARK_CY = 555
const WING = `
  <path d="M294 250C380 280 464 360 478 470L478 860L353 735C300 600 285 400 294 250Z"/>
  <path d="M224 320L242 312Q272 480 310 664Q242 500 224 320Z"/>
  <path d="M182 400L198 392Q230 520 272 632Q206 540 182 400Z"/>`
const MARK = `<g id="wing">${WING}</g><use href="#wing" transform="translate(1024 0) scale(-1 1)"/>
  <rect x="477" y="572" width="70" height="84"/>`

/**
 * @param {object} o
 * @param {number} o.w canvas width
 * @param {number} o.h canvas height
 * @param {number} o.frac mark width as a share of the shorter side
 * @param {string|null} o.bg background colour, null for transparent
 * @param {'square'|'rounded'|'circle'} [o.shape]
 * @param {string} [o.fill]
 */
function svg({ w, h, frac, bg, shape = 'square', fill = INK }) {
  const k = (frac * Math.min(w, h)) / MARK_W
  let ground = ''
  if (bg && shape === 'square') ground = `<rect width="${w}" height="${h}" fill="${bg}"/>`
  if (bg && shape === 'rounded') ground = `<rect width="${w}" height="${h}" rx="${w * 0.2227}" fill="${bg}"/>`
  if (bg && shape === 'circle') ground = `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}" fill="${bg}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${ground}<g fill="${fill}" transform="translate(${w / 2} ${h / 2}) scale(${+k.toFixed(5)}) translate(-512 -${MARK_CY})">${MARK}</g></svg>`
}

const chrome =
  process.env.CHROME ??
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ].find(existsSync)
if (!chrome) throw new Error('No Chromium browser found. Set CHROME to its binary.')

const work = mkdtempSync(join(tmpdir(), 'hh-icons-'))
let n = 0

/** Render an SVG to a PNG at its own size, then downscale to each target. */
function render(spec, targets, { opaque = false } = {}) {
  const page = join(work, `${n}.html`)
  const shot = join(work, `${n++}.png`)
  writeFileSync(
    page,
    `<!doctype html><style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block}</style>${svg(spec)}`,
  )
  execFileSync(chrome, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--default-background-color=00000000',
    `--window-size=${spec.w},${spec.h}`,
    `--screenshot=${shot}`,
    `file://${page}`,
  ], { stdio: 'ignore' })
  for (const [file, size] of targets) {
    // sips writes nothing without an operation, so copy full-size renders.
    if (size) execFileSync('sips', ['-z', String(size[1]), String(size[0]), shot, '--out', at(file)], { stdio: 'ignore' })
    else copyFileSync(shot, at(file))
    // App Store icons must not carry an alpha channel: round-trip through JPEG.
    if (opaque) {
      const jpg = join(work, 'flat.jpg')
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '100', at(file), '--out', jpg], { stdio: 'ignore' })
      execFileSync('sips', ['-s', 'format', 'png', jpg, '--out', at(file)], { stdio: 'ignore' })
    }
  }
}

// Tile proportions shared by every square icon.
const TILE = 0.571 // mark width on a full icon tile
const SAFE = 0.44 // inside the maskable / adaptive safe circle

// iOS app icon and the touch icon for Safari: opaque squares, iOS rounds them.
render({ w: 1024, h: 1024, frac: TILE, bg: PAPER }, [
  ['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'],
  ['public/apple-touch-icon.png', [180, 180]],
], { opaque: true })

// PWA icons.
render({ w: 1024, h: 1024, frac: TILE, bg: PAPER, shape: 'rounded' }, [
  ['public/icon512_rounded.png', [512, 512]],
  ['public/icon192_rounded.png', [192, 192]],
])
render({ w: 1024, h: 1024, frac: SAFE, bg: PAPER }, [
  ['public/icon512_maskable.png', [512, 512]],
  ['public/icon192_maskable.png', [192, 192]],
])

// Android launcher icons. The adaptive icon insets both layers by 16.7%,
// so the foreground is drawn at full tile size like the legacy icon.
const dpi = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
const mip = (name, base) =>
  Object.entries(dpi).map(([d, s]) => [`android/app/src/main/res/mipmap-${d}/${name}.png`, [base * s, base * s]])
render({ w: 1024, h: 1024, frac: TILE, bg: PAPER, shape: 'rounded' }, mip('ic_launcher', 48))
render({ w: 1024, h: 1024, frac: 0.52, bg: PAPER, shape: 'circle' }, mip('ic_launcher_round', 48))
render({ w: 1024, h: 1024, frac: 0.52, bg: null }, mip('ic_launcher_foreground', 108))
render({ w: 1024, h: 1024, frac: 0, bg: PAPER }, mip('ic_launcher_background', 108))

// Splash screens: the mark alone, light and dark.
const SPLASH = 0.26
const ios = 'ios/App/App/Assets.xcassets/Splash.imageset'
render({ w: 2732, h: 2732, frac: SPLASH, bg: PAPER }, [
  ...[1, 2, 3].map((s) => [`${ios}/Default@${s}x~universal~anyany.png`]),
  ...['', '-1', '-2'].map((s) => [`${ios}/splash-2732x2732${s}.png`]),
])
render({ w: 2732, h: 2732, frac: SPLASH, bg: NIGHT, fill: PAPER }, [1, 2, 3].map((s) => [`${ios}/Default@${s}x~universal~anyany-dark.png`]))

const res = at('android/app/src/main/res')
for (const dir of readdirSync(res).filter((d) => d.startsWith('drawable'))) {
  const file = join(res, dir, 'splash.png')
  if (!existsSync(file)) continue
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString()
  const [w, h] = [/pixelWidth: (\d+)/, /pixelHeight: (\d+)/].map((r) => +out.match(r)[1])
  const night = dir.includes('night')
  render({ w, h, frac: SPLASH, bg: night ? NIGHT : PAPER, fill: night ? PAPER : INK }, [[`android/app/src/main/res/${dir}/splash.png`]])
}

// Favicon: vector, the same rounded tile.
writeFileSync(at('public/favicon.svg'), svg({ w: 1024, h: 1024, frac: TILE, bg: PAPER, shape: 'rounded' }) + '\n')

rmSync(work, { recursive: true, force: true })
console.log('Icons and splash screens written.')
