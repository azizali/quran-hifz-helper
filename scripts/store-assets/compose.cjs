// Composes store screenshots from captured app screens.
// usage: SHOTS_DIR=<captures> node compose.cjs <outroot> [set filter | extras]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = process.argv[2];
const SHOTS = process.env.SHOTS_DIR;
const NM = path.resolve(__dirname, '../../node_modules/@fontsource');
const url = (p) => 'file://' + p;

const GOLD = '#e2bf6b';
const INK = '#2b2a33';
const PAPER = '#f4f4f6';

// The Hifz Helper mark, same geometry as scripts/make-icons.mjs (1024 box).
const WING = `<path d="M294 250C380 280 464 360 478 470L478 860L353 735C300 600 285 400 294 250Z"/>
  <path d="M224 320L242 312Q272 480 310 664Q242 500 224 320Z"/>
  <path d="M182 400L198 392Q230 520 272 632Q206 540 182 400Z"/>`;
const markSvg = (fill = INK) => `<svg viewBox="150 230 724 650" xmlns="http://www.w3.org/2000/svg"><g fill="${fill}"><g id="w">${WING}</g><use href="#w" transform="translate(1024 0) scale(-1 1)"/><rect x="477" y="572" width="70" height="84"/></g></svg>`;
const iconHtml = (size) => `<div class="icon" style="width:${size}px;height:${size}px;border-radius:${size * 0.2237}px">${markSvg()}</div>`;

// Eight-pointed star (two squares) used for the pattern and the rosette.
const star = (cx, cy, r, extra = '') => {
  const sq = (rot) => {
    const pts = [0, 1, 2, 3].map((i) => {
      const a = ((rot + i * 90) * Math.PI) / 180;
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    });
    return `<polygon points="${pts.join(' ')}" ${extra}/>`;
  };
  return sq(45) + sq(0);
};
const patternSvg = (tile) => {
  const t = tile, h = t / 2;
  const body = star(h, h, t * 0.3, `fill="none" stroke="${GOLD}" stroke-width="${t * 0.012}"`) +
    star(0, 0, t * 0.12, `fill="none" stroke="${GOLD}" stroke-width="${t * 0.01}"`) +
    star(t, 0, t * 0.12, `fill="none" stroke="${GOLD}" stroke-width="${t * 0.01}"`) +
    star(0, t, t * 0.12, `fill="none" stroke="${GOLD}" stroke-width="${t * 0.01}"`) +
    star(t, t, t * 0.12, `fill="none" stroke="${GOLD}" stroke-width="${t * 0.01}"`) +
    `<circle cx="${h}" cy="${h}" r="${t * 0.05}" fill="none" stroke="${GOLD}" stroke-width="${t * 0.01}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}">${body}</svg>`;
  return `url('data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}')`;
};
const rosette = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100">${star(50, 50, 44, `fill="none" stroke="${GOLD}" stroke-width="5"`)}<circle cx="50" cy="50" r="12" fill="${GOLD}"/></svg>`;

const statusBar = (h, kind) => {
  const fs_ = h * 0.36;
  const icons = `<svg height="${fs_ * 0.8}" viewBox="0 0 64 14"><g fill="#111">
    <rect x="0" y="9" width="3" height="5" rx="1"/><rect x="5" y="6" width="3" height="8" rx="1"/><rect x="10" y="3" width="3" height="11" rx="1"/><rect x="15" y="0" width="3" height="14" rx="1"/>
    <path d="M30 4.5a10 10 0 0 1 13 0l-1.6 1.7a7.6 7.6 0 0 0-9.8 0Zm3 3.2a5.6 5.6 0 0 1 7 0l-1.6 1.7a3.3 3.3 0 0 0-3.8 0Zm3.5 2.6 1.9 2-1.9 1.7-1.9-1.7Z"/>
    <rect x="48" y="1.5" width="13" height="11" rx="3" fill="none" stroke="#111" stroke-width="1.3" opacity=".5"/><rect x="50" y="3.5" width="9" height="7" rx="1.5"/><rect x="62" y="5" width="1.6" height="4" rx=".8" opacity=".5"/></g></svg>`;
  return `<div class="status ${kind}" style="height:${h}px;font-size:${fs_}px"><span>9:41</span>${icons}</div>`;
};

/** A phone (iphone or android) or tablet frame around a screenshot. */
function device({ kind, shot, width, css }) {
  // css = {w, h} of the captured viewport; status bar sits above it.
  const tablet = kind === 'ipad' || kind === 'atablet';
  const k = width / (css.w + 0); // px per css px of screen
  const statusCss = tablet ? 24 : 54;
  const screenW = width;
  const screenH = (css.h + statusCss) * k;
  const bezel = width * (tablet ? 0.028 : 0.035);
  const radius = width * (tablet ? 0.045 : 0.13);
  const cam = kind === 'iphone'
    ? `<div class="island" style="width:${screenW * 0.29}px;height:${screenW * 0.085}px;top:${statusCss * k * 0.2}px"></div>`
    : kind === 'android' ? `<div class="punch" style="width:${screenW * 0.035}px;height:${screenW * 0.035}px;top:${statusCss * k * 0.32}px"></div>` : '';
  const sb = kind === 'iphone'
    ? `<div class="status ios" style="height:${statusCss * k}px;font-size:${statusCss * k * 0.33}px;padding:0 ${screenW * 0.1}px 0 ${screenW * 0.12}px"><span>9:41</span>${statusBar(statusCss * k, '').match(/<svg[\s\S]*<\/svg>/)[0]}</div>`
    : `<div class="status" style="height:${statusCss * k}px;font-size:${statusCss * k * (tablet ? 0.55 : 0.3)}px;padding:0 ${screenW * (tablet ? 0.03 : 0.07)}px"><span>9:41</span>${statusBar(statusCss * k, '').match(/<svg[\s\S]*<\/svg>/)[0]}</div>`;
  return {
    k, statusPx: statusCss * k, bezel,
    outerW: screenW + 2 * bezel, outerH: screenH + 2 * bezel,
    html: `<div class="device ${kind}" style="padding:${bezel}px;border-radius:${radius + bezel}px">
      <div class="screen" style="width:${screenW}px;height:${screenH}px;border-radius:${radius}px">
        ${sb}${cam}<img src="${url(shot)}" style="width:${screenW}px;display:block">
      </div></div>`,
  };
}

/** An enlarged slice of the screenshot that floats over the device. */
function callout({ shot, css, crop, dev, devLeft, devTop, scale, left, top, rotate = 0 }) {
  const k = dev.k * scale;
  const w = crop.w * k, h = crop.h * k;
  return `<div class="callout" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px;transform:rotate(${rotate}deg);
    background-image:url('${url(shot)}');background-size:${css.w * k}px auto;background-position:${-crop.x * k}px ${-crop.y * k}px"></div>`;
}

const CSS = `
@font-face{font-family:R;font-weight:400;src:url(${url(NM + '/roboto/files/roboto-latin-400-normal.woff2')})}
@font-face{font-family:R;font-weight:500;src:url(${url(NM + '/roboto/files/roboto-latin-500-normal.woff2')})}
@font-face{font-family:R;font-weight:700;src:url(${url(NM + '/roboto/files/roboto-latin-700-normal.woff2')})}
@font-face{font-family:R;font-weight:900;src:url(${url(NM + '/roboto/files/roboto-latin-900-normal.woff2')})}
@font-face{font-family:Amiri;font-weight:700;src:url(${url(NM + '/amiri/files/amiri-arabic-700-normal.woff2')})}
*{box-sizing:border-box;margin:0}
html,body{overflow:hidden}
.stage{position:relative;overflow:hidden;font-family:R,sans-serif;color:#fff;
  background:radial-gradient(120% 60% at 50% 0%,#4338ca 0%,#2a2580 38%,#17144a 72%,#0e0c30 100%)}
.pattern{position:absolute;inset:0;opacity:.16;
  -webkit-mask-image:linear-gradient(180deg,#000 0%,rgba(0,0,0,.55) 45%,rgba(0,0,0,.15) 100%)}
.glow{position:absolute;border-radius:50%;filter:blur(60px);pointer-events:none}
.calli{position:absolute;font-family:Amiri;font-weight:700;color:${GOLD};opacity:.07;direction:rtl;white-space:nowrap;line-height:1}
.copy{position:absolute;left:0;right:0;text-align:center;padding:0 6%}
.copy h1{text-wrap:balance;font-weight:900;letter-spacing:-.02em;line-height:1.04}
.copy h1 em{font-style:normal;display:block;background:linear-gradient(180deg,#f7dc93,#d6a947);-webkit-background-clip:text;color:transparent}
.copy p{text-wrap:balance;color:#cfcdf6;font-weight:400;line-height:1.35;margin-top:.7em;opacity:.95}
.rule{display:flex;align-items:center;justify-content:center;gap:.5em;margin-bottom:.9em}
.rule i{display:block;height:2px;width:3.2em;background:linear-gradient(90deg,transparent,${GOLD})}
.rule i:last-child{transform:scaleX(-1)}
.device{position:relative;background:linear-gradient(145deg,#3b3a46,#111116 40%,#26252e);
  box-shadow:0 0 0 2px rgba(226,191,107,.35),0 60px 120px rgba(5,4,25,.65),0 20px 40px rgba(5,4,25,.45)}
.screen{position:relative;overflow:hidden;background:#fff}
.status{display:flex;align-items:center;justify-content:space-between;background:#fff;color:#111;font-weight:700;font-family:R}
.status.ios{padding-top:0}
.island{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:999px}
.punch{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:50%}
.callout{position:absolute;border-radius:28px;background-repeat:no-repeat;background-color:#fff;
  box-shadow:0 0 0 3px rgba(226,191,107,.85),0 40px 80px rgba(5,4,25,.55),0 10px 24px rgba(5,4,25,.35)}
.icon{background:${PAPER};display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px rgba(0,0,0,.35)}
.icon svg{width:72%}
.brand{display:flex;align-items:center;justify-content:center;gap:.45em;font-weight:700;color:#fff;margin-bottom:.9em}
`;

const page = (W, H, inner, bg = {}) => `<!doctype html><meta charset="utf-8"><style>${CSS}</style>
<div class="stage" style="width:${W}px;height:${H}px">
  <div class="pattern" style="background-image:${patternSvg(Math.round(W / 6.5))};background-size:${Math.round(W / 6.5)}px"></div>
  <div class="glow" style="width:${W * 0.9}px;height:${W * 0.9}px;left:${(bg.gx ?? 0.5) * W - W * 0.45}px;top:${(bg.gy ?? 0.62) * H - W * 0.45}px;background:radial-gradient(circle,rgba(99,102,241,.55),transparent 65%)"></div>
  ${inner}
</div>`;

// ---------- Slides ----------
const SLIDES = [
  { id: '01-memorize-ayah-by-ayah', shot: 'listen', hero: true,
    h: 'Memorize the Quran', em: 'ayah by ayah', p: 'Listen, repeat and recall at your own pace',
    callout: { crop: { x: 0, y: 773, w: 440, h: 129 }, side: 'bottom' } },
  { id: '02-repeat-until-it-sticks', shot: 'repeat',
    h: 'Repeat each ayah', em: 'until it sticks', p: 'Set how often each ayah and the whole range play',
    callout: { crop: { x: 10, y: 562, w: 420, h: 74 }, side: 'left' } },
  { id: '03-hide-and-test-yourself', shot: 'memorize',
    h: 'Hide the text.', em: 'Test yourself.', p: 'Recite from memory, then reveal. Mark what you know and what to revise.',
    callout: { crop: { x: 0, y: 179, w: 440, h: 54 }, side: 'right' } },
  { id: '04-real-mushaf-pages', shot: 'mushaf', shot2: 'indopak',
    h: 'Read from real', em: 'mushaf pages', p: 'Madinah and IndoPak layouts, line for line' },
  { id: '05-plan-your-daily-hifz', shot: 'playlists',
    h: 'Plan your', em: 'daily hifz', p: 'Your own playlists, every juz, Manzil and Al-Kahf on Friday',
    callout: { crop: { x: 4, y: 248, w: 432, h: 54 }, side: 'left' } },
  { id: '06-focus-on-the-ayahs', shot: 'focusplay',
    h: 'Focus on', em: 'the ayahs', p: 'Hide the controls and turn on tajweed colours',
    callout: { crop: { x: 0, y: 488, w: 440, h: 86 }, side: 'right' } },
  { id: '07-uthmani-indopak-naskh', shot: 'text',
    h: 'Uthmani, IndoPak', em: 'or Naskh', p: 'Pick your script, text size and translation' },
  { id: '08-repeat-just-a-few-words', shot: 'words',
    h: 'Repeat just', em: 'a few words', p: 'Tap the first word and the last, and hear them until they stick',
    callout: { crop: { x: 0, y: 804, w: 440, h: 98 }, side: 'bottom' } },
];

/** Portrait store screenshot. kind: iphone | android | ipad | atablet */
function slideHtml(s, W, H, kind) {
  const tablet = kind === 'ipad' || kind === 'atablet';
  const css = tablet ? { w: 834, h: 1092 } : { w: 440, h: 902 };
  const dir = path.join(SHOTS, tablet ? 'tablet' : 'phone');
  const shot = path.join(dir, s.shot + '.png');
  const u = W / 100;

  const hSize = tablet ? 6.2 * u : kind === 'android' ? 8.6 * u : 8.8 * u;
  const pSize = hSize * 0.42;
  const top = (s.hero ? 0.045 : 0.055) * H;
  const brand = s.hero
    ? `<div class="brand" style="font-size:${hSize * 0.5}px">${iconHtml(hSize * 1.25)}<span>Hifz Helper</span></div>`
    : `<div class="rule" style="font-size:${hSize * 0.4}px"><i></i>${rosette(hSize * 0.42)}<i></i></div>`;
  const copy = `<div class="copy" style="top:${top}px"><div style="font-size:${hSize}px">${brand}</div>
    <h1 style="font-size:${hSize}px">${s.h}<em>${s.em}</em></h1><p style="font-size:${pSize}px;max-width:${tablet ? 64 : 88}%;margin-left:auto;margin-right:auto">${s.p}</p></div>`;

  const twin = !!s.shot2 && !tablet;
  const devW = twin ? W * (tablet ? 0.44 : 0.47) : W * (tablet ? 0.86 : 0.8);
  let wrapW, body = '';
  if (twin) {
    const d1 = device({ kind, shot, width: devW, css });
    const d2 = device({ kind, shot: path.join(dir, s.shot2 + '.png'), width: devW, css });
    wrapW = W * 0.84;
    const lab = (txt, style) => `<div style="position:absolute;${style};font:700 ${pSize * 0.95}px R;color:#1e1b4b;background:linear-gradient(180deg,#f7dc93,#d6a947);padding:.4em 1em;border-radius:999px;box-shadow:0 14px 34px rgba(0,0,0,.4);z-index:5">${txt}</div>`;
    body = `<div style="position:absolute;left:0;top:${d1.outerH * 0.16}px;transform:rotate(-4deg);transform-origin:bottom center">${d2.html}</div>
      <div style="position:absolute;right:0;top:0;transform:rotate(4deg);z-index:2;transform-origin:bottom center">${d1.html}</div>
      ${lab('IndoPak', `left:${wrapW * 0.06}px;top:${d1.outerH * 1.0}px`)}${lab('Madinah', `right:${wrapW * 0.06}px;top:${d1.outerH * 0.8}px`)}
      <div style="height:${d1.outerH * 1.2}px"></div>`;
  } else {
    const d = device({ kind, shot, width: devW, css });
    wrapW = d.outerW;
    body = d.html;
    if (s.callout && !tablet) {
      const c = s.callout;
      const scale = (W * 0.9) / (c.crop.w * d.k);
      const cw = c.crop.w * d.k * scale, ch = c.crop.h * d.k * scale;
      const cy = d.bezel + d.statusPx + c.crop.y * d.k;
      const shift = c.side === 'left' ? -W * 0.035 : c.side === 'right' ? W * 0.035 : 0;
      const cx = (d.outerW - cw) / 2 + shift;
      const ty = c.side === 'bottom' ? cy - ch * 0.12 : cy - (ch - c.crop.h * d.k) / 2;
      body += callout({ shot, css, crop: c.crop, dev: d, scale, left: cx, top: ty, rotate: c.side === 'left' ? -2 : c.side === 'right' ? 2 : 0 });
    }
  }
  const gap = H * 0.035, bottomPad = H * 0.035;
  const fit = `<script>
    document.fonts.ready.then(()=>{const copy=document.querySelector('.copy'),wrap=document.querySelector('.devwrap');
    const t=copy.getBoundingClientRect().bottom+${gap};
    const s=Math.min(1,(${H - bottomPad}-t)/wrap.offsetHeight);
    const avail=${H - bottomPad}-t, hh=wrap.offsetHeight*s; wrap.style.top=(t+Math.max(0,(avail-hh)/2))+'px';wrap.style.transform='translateX(-50%) scale('+s+')';document.body.dataset.ready=1;});
  </script>`;
  const inner = copy + `<div class="devwrap" style="position:absolute;left:50%;width:${wrapW}px;transform-origin:top center">${body}</div>` + fit;
  return page(W, H, inner);
}

function featureGraphicHtml() {
  const W = 1024, H = 500;
  const css = { w: 440, h: 902 };
  const d = device({ kind: 'android', shot: path.join(SHOTS, 'phone/listen.png'), width: 300, css });
  const d2 = device({ kind: 'android', shot: path.join(SHOTS, 'phone/memorize.png'), width: 270, css });
  const inner = `
  
  <div style="position:absolute;left:64px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:470px">
    <div class="brand" style="justify-content:flex-start;font-size:30px;margin-bottom:26px">${iconHtml(76)}<span>Hifz Helper</span></div>
    <div class="copy" style="position:static;text-align:left;padding:0">
      <h1 style="font-size:46px">Memorize the Quran<em>ayah by ayah</em></h1>
      <p style="font-size:21px;margin-top:16px">Listen, repeat, hide and recall.<br>Mushaf pages, tajweed and playlists.</p>
    </div>
  </div>
  <div style="position:absolute;left:590px;top:160px;transform:rotate(-8deg)">${d2.html}</div>
  <div style="position:absolute;left:770px;top:52px;transform:rotate(6deg)">${d.html}</div>`;
  return page(W, H, inner, { gx: 0.78, gy: 0.5 });
}

function playIconHtml() {
  return `<!doctype html><meta charset="utf-8"><style>*{margin:0}#i{width:512px;height:512px;background:${PAPER};border-top-left-radius:2px;display:flex;align-items:center;justify-content:center}svg{width:66%}</style><div id="i">${markSvg()}</div>`;
}

async function render(b, html, file, W, H, opts = {}) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const tmp = path.join(SHOTS, '_render.html');
  fs.writeFileSync(tmp, html);
  await p.goto(url(tmp));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => !document.querySelector('.devwrap') || document.body.dataset.ready);
  await p.waitForTimeout(250);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await p.screenshot({ path: file, ...opts });
  await ctx.close();
}

(async () => {
  const only = process.argv[3];
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const sets = [
    { dir: 'ios/iphone-6.9in_1320x2868', W: 1320, H: 2868, kind: 'iphone' },
    { dir: 'ios/ipad-13in_2064x2752', W: 2064, H: 2752, kind: 'ipad' },
    { dir: 'android/phone_1080x1920', W: 1080, H: 1920, kind: 'android' },
    { dir: 'android/tablet-10in_1440x2560', W: 1440, H: 2560, kind: 'atablet' },
  ];
  for (const set of sets) {
    if (only && !set.dir.includes(only)) continue;
    for (const s of SLIDES) {
      await render(b, slideHtml(s, set.W, set.H, set.kind), path.join(OUT, set.dir, s.id + '.png'), set.W, set.H);
    }
  }
  if (!only || only === 'extras') {
    await render(b, featureGraphicHtml(), path.join(OUT, 'android/feature-graphic_1024x500/feature-graphic.png'), 1024, 500);
    await render(b, playIconHtml(), path.join(OUT, 'android/app-icon_512x512/app-icon.png'), 512, 512, { omitBackground: true });
  }
  await b.close();
})();
