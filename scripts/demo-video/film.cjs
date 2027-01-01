// Films the real app, one short clip per feature, for compose.cjs to build the demo from.
// Only the phone's screen is filmed. Taps, sounds and the moments that matter are written
// down beside it, so the camera, the fingertip and the sound can be added afterwards.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const PHONE = { width: 390, height: 844 };
const SCALE = 3;
const AYAH_VIEW = { tour: 'done', rangeTipSeen: true, surahNumber: 113, ayatRange: [1, 5], repeatEach: 1, repeatWhole: 1 };
const MUSHAF = { ...AYAH_VIEW, pageLayout: 'madani15' };
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const PLAYLISTS = [
  { id: 'u1', name: 'My daily hifz', description: '', items: [{ surahNumber: 67, ayatRange: [1, 10] }, { surahNumber: 78, ayatRange: [1, 16] }], days: everyDay, createdAt: 1 },
  { id: 'u2', name: 'Weekend revision', items: [{ surahNumber: 36, ayatRange: [1, 30] }], days: [5, 6], createdAt: 2 },
];

const CLIPS = {
  reader: {
    seed: MUSHAF,
    act: async ({ tap, wait, mark, text }) => {
      await wait(1);
      mark('start');
      await tap('[data-tour="reciter"]', { after: 1 });
      await tap(text('Mahmoud Al-Husary'), { after: 1.4 });
    },
  },
  ayah: {
    seed: AYAH_VIEW,
    act: async ({ tap, wait, mark, button, played }) => {
      mark('start');
      // Once for the first ayah, once more for the last: a range of one.
      await tap('[data-ayat="1"] .ayah-mark', { after: 0.25 });
      await tap('[data-ayat="1"] .ayah-mark', { after: 0.9 });
      mark('chosen');
      await tap('[data-tour="repeat"]', { after: 0.6 });
      await tap(button('More each ayah'), { after: 0.35 });
      await tap(button('More each ayah'), { after: 0.6 });
      await tap(button('Done'), { after: 0.6 });
      mark('ready');
      await tap('.player-play button', { after: 0 });
      await played();
      await wait(0.6);
    },
  },
  words: {
    seed: AYAH_VIEW,
    act: async ({ tap, wait, mark, button }) => {
      mark('start');
      await tap('[data-ayat="3"] .ayah-mark', { after: 0.5 });
      await tap('[data-tour="words"]', { after: 0.7 });
      mark('choose');
      await tap('[data-ayat="3"] [data-word="2"]', { after: 0.5 });
      await tap('[data-ayat="3"] [data-word="4"]', { after: 0.9 });
      mark('ready');
      await tap('.player-play button', { after: 0 });
      await wait(15);
      await tap('.player-play button', { after: 0.3 });
    },
  },
  memorize: {
    seed: MUSHAF,
    act: async ({ app, tap, wait, mark }) => {
      const word = (n, w) => `.mushaf-ayah[data-surah="113"][data-ayah="${n}"] [data-word="${w}"]`;
      await wait(1);
      mark('start');
      await tap(app.getByRole('button', { name: 'Memorize', exact: true }), { after: 1.3 });
      await tap(word(3, 0), { after: 1 });
      mark('mistake');
      await tap(word(3, 2), { hold: 0.8, after: 0.9 });
      await tap(app.locator('.mistake-panel [aria-labelledby="mistake-letters"] button').first(), { after: 1.6 });
    },
  },
  week: {
    seed: { ...AYAH_VIEW, playlists: PLAYLISTS },
    act: async ({ tap, mark, button }) => {
      mark('start');
      await tap('[data-tour="playlists"]', { after: 2.2 });
      await tap(button('Done'), { after: 0.4 });
      mark('offline');
      await tap('[data-tour="offline"]', { after: 2.2 });
    },
  },
};

// Every sound the app starts is written down, to be laid under the film afterwards.
const listen = () => {
  const log = (window.top.__sounds ??= []);
  const play = HTMLMediaElement.prototype.play;
  const known = new WeakSet();
  HTMLMediaElement.prototype.play = function () {
    if (!known.has(this)) {
      known.add(this);
      const off = () => {
        const last = log.findLast((s) => s.src === this.currentSrc && !s.off);
        if (last) last.off = Date.now();
      };
      this.addEventListener('playing', () => { off(); log.push({ on: Date.now(), from: this.currentTime, src: this.currentSrc, loop: this.loop }); });
      for (const type of ['pause', 'ended', 'seeking', 'emptied']) this.addEventListener(type, off);
    }
    return play.call(this);
  };
  // Kept, as the app lets go of a recording once it has changed to another.
  const make = URL.createObjectURL;
  const blobs = (window.top.__blobs ??= {});
  URL.createObjectURL = (blob) => {
    const url = make.call(URL, blob);
    blobs[url] = blob;
    return url;
  };
};

/** Films one clip into `dir`: numbered frames, its sounds, and clip.json describing them. */
async function film(name, dir, appUrl) {
  const { seed, act } = CLIPS[name];
  fs.mkdirSync(dir, { recursive: true });
  const size = { width: PHONE.width * SCALE, height: PHONE.height * SCALE };
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: size, hasTouch: true, serviceWorkers: 'block' });
    await context.addInitScript((values) => {
      if (window.top !== window && !sessionStorage.seeded) {
        localStorage.clear();
        for (const [key, value] of Object.entries(values)) localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.seeded = '1';
      }
    }, seed);
    await context.addInitScript(listen);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const body = `<!doctype html><style>body{margin:0;overflow:hidden}iframe{border:0;width:${PHONE.width}px;height:${PHONE.height}px;transform:scale(${SCALE});transform-origin:0 0}</style><iframe src="/"></iframe>`;
    await page.route('**/film.html', (route) => route.fulfill({ body, contentType: 'text/html' }));
    await page.goto(`${appUrl}film.html`);
    const app = page.frameLocator('iframe');
    await app.locator('[data-tour="play"]').waitFor();
    await page.waitForTimeout(2000);

    const cdp = await context.newCDPSession(page);
    const frames = [];
    const taps = [];
    const marks = {};
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = `${String(frames.length).padStart(5, '0')}.jpg`;
      fs.writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
      frames.push({ file, at: metadata.timestamp * 1000 });
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: size.width, maxHeight: size.height });

    const wait = (seconds) => page.waitForTimeout(seconds * 1000);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    const tap = async (target, { hold = 0.09, after = 0.6 } = {}) => {
      const locator = typeof target === 'string' ? app.locator(target).first() : target;
      await locator.waitFor({ state: 'attached' });
      // Once it has stopped moving: a sheet slides up with its buttons.
      const at = await locator.evaluate(async (el) => {
        el.scrollIntoView({ block: 'nearest' });
        const middle = () => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
        for (let last = middle(), still = 0; still < 3; ) {
          await new Promise((done) => setTimeout(done, 50));
          const now = middle();
          still = now.x === last.x && now.y === last.y ? still + 1 : 0;
          last = now;
        }
        return middle();
      });
      await wait(0.3); // room for the fingertip to arrive
      taps.push({ at: Date.now(), hold, ...at });
      await touch('touchStart', { x: at.x * SCALE, y: at.y * SCALE });
      await wait(hold);
      await touch('touchEnd');
      await wait(after);
    };
    await act({
      app, tap, wait,
      mark: (label) => { marks[label] = Date.now(); },
      text: (value) => app.getByText(value).first(),
      button: (label) => app.getByRole('button', { name: label }).first(),
      played: async () => {
        for (const state of ['playing', 'idle']) await app.locator(`[data-tour="play"][data-state="${state}"]`).waitFor({ timeout: 25000 });
      },
    });
    const end = Date.now();
    await cdp.send('Page.stopScreencast');
    const sounds = await page.evaluate(() => {
      const read = (blob) => new Promise((done) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
      return Promise.all((window.__sounds ?? []).filter((s) => window.__blobs[s.src]).map(async (s) => ({ ...s, data: await read(window.__blobs[s.src]) })));
    });

    const start = frames[0].at;
    const since = (at) => (at - start) / 1000;
    const clip = {
      length: since(end),
      frames: frames.map(({ file, at }) => ({ file, at: since(at) })),
      taps: taps.map((t) => ({ ...t, at: since(t.at) })),
      marks: Object.fromEntries(Object.entries(marks).map(([label, at]) => [label, since(at)])),
      sounds: sounds.map(({ on, off, from, loop, data }, i) => {
        const file = `sound${i}`;
        fs.writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
        return { file, at: since(on), length: ((off ?? end) - on) / 1000, from, loop };
      }),
    };
    fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify(clip));
    return clip;
  } finally {
    await browser.close();
  }
}

module.exports = { CLIPS, PHONE, film };

if (require.main === module) {
  const [, , name, dir] = process.argv;
  film(name, dir, process.env.APP_URL || 'http://localhost:5288/').then(({ frames, length, marks, taps, sounds }) =>
    console.log(name, `${frames.length} frames, ${length.toFixed(1)} s`, JSON.stringify({ marks, taps: taps.map((t) => [+t.at.toFixed(2), Math.round(t.x), Math.round(t.y)]), sounds })));
}
