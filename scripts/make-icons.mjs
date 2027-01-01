// Generates every app icon and splash screen from the Hifz Helper mark.
// The mark itself is drawn in mark.cjs.
//
// Usage: node scripts/make-icons.mjs
// Needs macOS (sips) and a Chromium browser for rendering. Set CHROME to its
// binary if it isn't Chrome, Brave or Edge in /Applications.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COLOURS, TILE, markSvg } from './mark.cjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const at = (...p) => join(root, ...p)

const PAPER = '#f4f4f6'
const NIGHT = '#17161c'
const { ground: YELLOW } = COLOURS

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
    `<!doctype html><style>html,body{margin:0;background:transparent;overflow:hidden}svg{display:block}</style>${markSvg(spec)}`,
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

// The mark's height on the icons that get cut to a circle.
const SAFE = 0.6 // inside the maskable safe circle
const ROUND = 0.66 // inside a round launcher icon

// iOS app icon and the touch icon for Safari: opaque squares, iOS rounds them.
render({ w: 1024, h: 1024, frac: TILE }, [
  ['ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'],
  ['public/apple-touch-icon.png', [180, 180]],
], { opaque: true })

// PWA icons.
render({ w: 1024, h: 1024, frac: TILE, shape: 'rounded' }, [
  ['public/icon512_rounded.png', [512, 512]],
  ['public/icon192_rounded.png', [192, 192]],
])
render({ w: 1024, h: 1024, frac: SAFE }, [
  ['public/icon512_maskable.png', [512, 512]],
  ['public/icon192_maskable.png', [192, 192]],
])

// Android launcher icons. The adaptive icon insets both layers by 16.7%,
// so the foreground is drawn to what is left. The background fills its whole layer,
// or its edges would show as the launcher moves it.
const dpi = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
const mip = (name, base) =>
  Object.entries(dpi).map(([d, s]) => [`android/app/src/main/res/mipmap-${d}/${name}.png`, [base * s, base * s]])
render({ w: 1024, h: 1024, frac: TILE, shape: 'rounded' }, mip('ic_launcher', 48))
render({ w: 1024, h: 1024, frac: ROUND, shape: 'circle' }, mip('ic_launcher_round', 48))
render({ w: 1024, h: 1024, frac: ROUND, ground: null }, mip('ic_launcher_foreground', 108))
render({ w: 1024, h: 1024, frac: 0 }, mip('ic_launcher_background', 108))

// Splash screens: the mark alone, its inner line cut out of it. Yellow on the dark one.
const light = { ground: PAPER, line: PAPER }
const dark = { ground: NIGHT, ink: YELLOW, line: NIGHT }
const SPLASH = 0.3
const ios = 'ios/App/App/Assets.xcassets/Splash.imageset'
render({ w: 2732, h: 2732, frac: SPLASH, ...light }, [
  ...[1, 2, 3].map((s) => [`${ios}/Default@${s}x~universal~anyany.png`]),
  ...['', '-1', '-2'].map((s) => [`${ios}/splash-2732x2732${s}.png`]),
])
render({ w: 2732, h: 2732, frac: SPLASH, ...dark }, [1, 2, 3].map((s) => [`${ios}/Default@${s}x~universal~anyany-dark.png`]))

const res = at('android/app/src/main/res')
for (const dir of readdirSync(res).filter((d) => d.startsWith('drawable'))) {
  const file = join(res, dir, 'splash.png')
  if (!existsSync(file)) continue
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString()
  const [w, h] = [/pixelWidth: (\d+)/, /pixelHeight: (\d+)/].map((r) => +out.match(r)[1])
  const night = dir.includes('night')
  render({ w, h, frac: SPLASH, ...(night ? dark : light) }, [[`android/app/src/main/res/${dir}/splash.png`]])
}

// Favicon: vector, the same rounded tile.
writeFileSync(at('public/favicon.svg'), markSvg({ w: 1024, h: 1024, frac: TILE, shape: 'rounded' }) + '\n')

rmSync(work, { recursive: true, force: true })
console.log('Icons and splash screens written.')
