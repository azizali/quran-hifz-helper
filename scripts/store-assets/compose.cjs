// Composes store screenshots from captured app screens: flat blocks of the icon's
// yellow, navy and white, a big headline, and the detail that matters enlarged.
// usage: SHOTS_DIR=<captures> node compose.cjs <outroot> [set filter | extras]
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { COLOURS, TILE, markSvg } = require('../mark.cjs');

const OUT = process.argv[2];
const SHOTS = process.env.SHOTS_DIR;
const FONT = path.resolve(__dirname, '../../node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2');
const url = (p) => 'file://' + p;

const { ground: YELLOW, ink: NAVY } = COLOURS;
const WHITE = '#ffffff';

/** `second` colours the headline's second line; `frame` is the device, `edge` the enlarged detail's outline. */
const THEMES = {
  yellow: { ground: YELLOW, text: NAVY, second: NAVY, frame: NAVY, edge: NAVY },
  navy: { ground: NAVY, text: WHITE, second: YELLOW, frame: YELLOW, edge: YELLOW },
  white: { ground: WHITE, text: NAVY, second: NAVY, frame: NAVY, edge: YELLOW },
};

// Layouts are drawn on a canvas 1080 units wide and scaled up to each store size.
const UNITS = 1080;
const SCREENS = {
  phone: { w: 440, h: 902, status: 44, bezel: 0.032, radius: 0.115 },
  tablet: { w: 834, h: 1092, status: 26, bezel: 0.024, radius: 0.04 },
};
const SETS = [
  { dir: 'ios/iphone-6.9in_1320x2868', W: 1320, H: 2868, screen: 'phone', camera: 'island', textTop: 150, size: 164, top: 760, width: 860 },
  { dir: 'ios/ipad-13in_2064x2752', W: 2064, H: 2752, screen: 'tablet', textTop: 72, size: 120, top: 452, width: 880 },
  { dir: 'android/phone_1080x1920', W: 1080, H: 1920, screen: 'phone', camera: 'punch', textTop: 104, size: 160, top: 680, width: 820 },
  { dir: 'android/tablet-10in_1440x2560', W: 1440, H: 2560, screen: 'tablet', camera: 'punch', textTop: 120, size: 150, top: 660, width: 960 },
];

// `detail` is the part to enlarge, [x, y, width, height] in the capture's CSS pixels.
// `rest` is where its lower edge sits, when that isn't the end of the part itself.
const SLIDES = [
  { id: '01-memorize-the-quran', shot: 'listen', theme: 'yellow', hero: true,
    h: ['Memorize', 'the Quran'], p: 'Listen, repeat and recall,<br>ayah by ayah' },
  { id: '02-repeat-just-a-few-words', shot: 'words', theme: 'navy',
    h: ['Repeat just', 'a few words'], p: 'Tap the first and the last, then listen',
    detail: { phone: [0, 301, 440, 175], tablet: [0, 232, 834, 120] } },
  { id: '03-hide-it-recite-it', shot: 'memorize', theme: 'white',
    h: ['Hide it.', 'Recite it.'], p: 'Then mark what you know by heart',
    detail: { phone: [0, 238, 440, 165], tablet: [0, 187, 834, 148] } },
  { id: '04-real-mushaf-pages', shot: 'mushaf', theme: 'yellow',
    h: ['Real mushaf', 'pages'], p: 'Madinah and IndoPak, line for line',
    detail: { phone: [0, 234, 440, 181], tablet: [145, 186, 544, 231] },
    rest: { phone: 465, tablet: 475 } },
  { id: '05-repeat-until-it-sticks', shot: 'repeat', theme: 'navy',
    h: ['Repeat until', 'it sticks'], p: 'Each ayah, and the whole range',
    detail: { phone: [0, 504, 440, 386], tablet: [193, 694, 448, 386] } },
  { id: '06-plan-your-daily-hifz', shot: 'playlists', theme: 'white',
    h: ['Plan your', 'daily hifz'], p: 'Your own playlists, on the days you choose',
    detail: { phone: [0, 214, 440, 203], tablet: [193, 404, 448, 203] } },
  { id: '07-choose-your-script', shot: 'text', theme: 'yellow',
    h: ['Choose', 'your script'], p: 'Uthmani, IndoPak or Naskh',
    detail: { phone: [0, 228, 440, 382], tablet: [193, 239, 448, 382] },
    rest: { tablet: 776 } },
  { id: '08-focus-on-the-ayahs', shot: 'focusplay', theme: 'navy',
    h: ['Focus on', 'the ayahs'], p: 'Hide the controls and just recite',
    detail: { phone: [0, 227, 440, 173], tablet: [0, 235, 834, 181] } },
];

const shotPath = (screen, shot) => path.join(SHOTS, screen, `${shot}.png`);

const outerWidth = (screen, width) => width * (1 + 2 * SCREENS[screen].bezel);

/** A phone or tablet around a capture. `width` is the width of its screen. */
function device({ screen, camera, shot, width, left, top, frame, }) {
  const s = SCREENS[screen];
  const k = width / s.w;
  const bezel = width * s.bezel;
  const radius = width * s.radius;
  const cameras = {
    island: `<i style="top:${11 * k}px;width:${104 * k}px;height:${27 * k}px"></i>`,
    punch: `<i style="top:${(s.status / 2 - 7) * k}px;width:${14 * k}px;height:${14 * k}px"></i>`,
  };
  const battery = `<svg height="${12 * k}" viewBox="0 0 34 14"><rect x="1" y="1" width="27" height="12" rx="4" fill="none" stroke="#111" stroke-width="1.6"/><rect x="3.5" y="3.5" width="19" height="7" rx="2" fill="#111"/><rect x="30" y="5" width="2.4" height="4" rx="1" fill="#111"/></svg>`;
  return `<div class="device" style="left:${left}px;top:${top}px;padding:${bezel}px;border-radius:${radius + bezel}px;background:${frame}">
    <div class="screen" style="width:${width}px;border-radius:${radius}px">
      <div class="status" style="height:${s.status * k}px;padding:0 ${(screen === 'phone' ? 32 : 22) * k}px;font-size:${15 * k}px"><span>9:41</span>${battery}</div>
      ${cameras[camera] ?? ''}<img src="${url(shotPath(screen, shot))}" style="width:${width}px">
    </div></div>`;
}

const OUTLINE = 14;

/** Part of the capture, enlarged over the place it comes from. */
function detail({ set, slide, H, edge }) {
  const s = SCREENS[set.screen];
  const [x, y, w, h] = slide.detail[set.screen];
  const k = set.width / s.w;
  const width = w === s.w ? 1000 : 820;
  const zoom = width / w;
  const height = h * zoom;
  // Its outline ends where a row of the screen ends, so no line of Quran below is cut
  // through. One that would reach the bottom runs off it, like the sheet it shows.
  const rowEnd = slide.rest?.[set.screen] ?? y + h + 3;
  const bottom = set.top + set.width * s.bezel + (s.status + rowEnd) * k - OUTLINE;
  const top = Math.min(bottom, H) - height;
  return `<div class="detail" style="left:${(UNITS - width) / 2}px;top:${top}px;width:${width}px;height:${height}px;box-shadow:0 0 0 ${OUTLINE}px ${edge};
    background-image:url('${url(shotPath(set.screen, slide.shot))}');background-size:${s.w * zoom}px auto;background-position:${-x * zoom}px ${-y * zoom}px"></div>`;
}

const headline = ({ lines, p, theme, top, size, small = Math.max(38, size * 0.27) }) => `<div class="copy" style="top:${top}px;color:${theme.text}">
  <h1 style="font-size:${size}px">${lines[0]}<br><span style="color:${theme.second}">${lines[1]}</span></h1>
  <p style="font-size:${small}px">${p}</p></div>`;

const MARK_RATIO = 0.8; // width for height
const mark = ({ height, left, top }) =>
  `<div class="mark" style="left:${left}px;top:${top}px">${markSvg({ w: height * MARK_RATIO, h: height, frac: 1 / MARK_RATIO, ground: null })}</div>`;

/** The first picture carries the icon's masjid beside a slightly smaller headline. */
function heroMark({ set, size }) {
  const right = UNITS - 50;
  const room = right - (110 + size * 4.36); // 4.36: how wide "Memorize" is for its size
  const height = Math.min(room / MARK_RATIO, set.top - set.textTop - 40);
  return mark({ height, left: right - height * MARK_RATIO, top: set.textTop });
}

const page = ({ W, H, units = W }, ground, inner) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Outfit;font-weight:100 900;src:url(${url(FONT)})}
*{box-sizing:border-box;margin:0}
html{overflow:hidden;background:${ground}}
body{width:${units}px;height:${(H * units) / W}px;zoom:${W / units};position:relative;font-family:Outfit}
.copy{position:absolute;left:80px;right:60px;z-index:1}
h1{font-weight:800;line-height:.98;letter-spacing:-.035em;white-space:nowrap}
p{font-weight:500;line-height:1.25;margin-top:.6em;white-space:nowrap}
.device,.detail,.mark,.name{position:absolute}
.screen{position:relative;overflow:hidden;background:#fff}
.screen img,.mark svg{display:block}
.screen i{position:absolute;left:50%;transform:translateX(-50%);background:#111;border-radius:999px}
.status{display:flex;align-items:center;justify-content:space-between;color:#111;font-weight:600}
.detail{border-radius:44px;background-color:#fff;background-repeat:no-repeat}
.name{font-weight:700;font-size:60px;color:${NAVY};letter-spacing:-.02em}
</style>${inner}`;

function slideHtml(slide, set) {
  const H = (set.H * UNITS) / set.W;
  const theme = THEMES[slide.theme];
  const size = slide.hero ? Math.min(set.size, 136) : set.size;
  const extra = slide.hero ? heroMark({ set, size }) : detail({ set, slide, H, edge: theme.edge });
  const left = (UNITS - outerWidth(set.screen, set.width)) / 2;
  return page({ ...set, units: UNITS }, theme.ground,
    device({ ...set, shot: slide.shot, frame: theme.frame, left }) + extra +
      headline({ lines: slide.h, p: slide.p, theme, top: set.textTop, size }));
}

function featureGraphicHtml() {
  const theme = THEMES.yellow;
  const phone = { screen: 'phone', camera: 'punch', frame: NAVY };
  return page({ W: 1024, H: 500 }, YELLOW,
    `<style>.copy{left:56px}</style>` +
      mark({ height: 196, left: 42, top: 42 }) +
      `<div class="name" style="left:216px;top:176px;font-size:44px">Hifz Helper</div>` +
      headline({ lines: SLIDES[0].h, p: 'Listen, repeat and recall, ayah by ayah', theme, top: 262, size: 78, small: 25 }) +
      device({ ...phone, shot: 'listen', width: 204, left: 548, top: 46 }) +
      device({ ...phone, shot: 'memorize', width: 204, left: 782, top: 92 }));
}

/** Play asks for a 32-bit icon. A page screenshot drops an unused alpha channel; a canvas keeps it. */
async function renderPlayIcon(browser, file) {
  const p = await browser.newPage();
  const png = await p.evaluate(async (svg) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  }, markSvg({ w: 512, h: 512, frac: TILE }));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(png, 'base64'));
  await p.close();
}

/** Renders `html` to a file W x H pixels. */
async function render(browser, html, file, { W, H }) {
  const context = await browser.newContext({ viewport: { width: W, height: H } });
  const p = await context.newPage();
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'store-page-')), 'page.html');
  fs.writeFileSync(tmp, html);
  await p.goto(url(tmp));
  await p.evaluate(() => document.fonts.ready);
  const spill = await p.evaluate(() => [...document.querySelectorAll('h1,p')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
  if (spill.length) throw new Error(`Text runs off ${file}: ${spill.join(' / ')}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await p.screenshot({ path: file });
  await context.close();
  fs.rmSync(path.dirname(tmp), { recursive: true });
}

(async () => {
  const only = process.argv[3];
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const set of SETS.filter((s) => !only || s.dir.includes(only))) {
      const dir = path.join(OUT, set.dir);
      fs.rmSync(dir, { recursive: true, force: true }); // or renamed slides would stay behind
      for (const slide of SLIDES) {
        await render(browser, slideHtml(slide, set), path.join(dir, `${slide.id}.png`), set);
      }
    }
    if (!only || only === 'extras') {
      await render(browser, featureGraphicHtml(), path.join(OUT, 'android/feature-graphic_1024x500/feature-graphic.png'), { W: 1024, H: 500 });
      await renderPlayIcon(browser, path.join(OUT, 'android/app-icon_512x512/app-icon.png'));
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
