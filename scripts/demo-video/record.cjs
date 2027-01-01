// Films the app for the demo video: one week of someone memorizing Al-Mulk.
// The app runs for real in a phone frame, with captions beside it (wide) or above it (tall).
//
// usage: APP_URL=http://localhost:5288/ node record.cjs <wide|tall> <out.mp4>
// Needs ffmpeg, a dev server at APP_URL, and the internet for the recitation.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { TILE, markSvg } = require('../mark.cjs');

const [, , shape = 'wide', out = 'demo.mp4'] = process.argv;
const APP = process.env.APP_URL || 'http://localhost:5288/';
const STAGE = {
  wide: { width: 1920, height: 1080, scale: 1.16, left: 1230, top: 50 },
  tall: { width: 1080, height: 1920, scale: 1.62, left: 224, top: 470 },
}[shape];
const PHONE = { width: 390, height: 844 };
const SEED = { tour: 'done', rangeTipSeen: true, surahNumber: 1, ayatRange: [1, 7] };

const stage = `<!doctype html><meta charset="utf-8"><style>
@import url(/node_modules/@fontsource/roboto/400.css);@import url(/node_modules/@fontsource/roboto/700.css);
*{box-sizing:border-box}body{margin:0;width:${STAGE.width}px;height:${STAGE.height}px;overflow:hidden;font-family:Roboto,sans-serif;background:#f6eee3;color:#1d1c2b;transition:background 1s,color 1s}
body[data-sky=day]{background:#eceffa}body[data-sky=night]{background:#14142b;color:#f2f1f8}
#say{position:absolute;transition:opacity .35s,transform .35s}#say.off{opacity:0;transform:translateY(14px)}
.wide #say{left:130px;top:0;width:920px;height:1080px;display:flex;flex-direction:column;justify-content:center}
.tall #say{left:80px;right:80px;top:70px;height:370px;display:flex;flex-direction:column;justify-content:center}
#when{font-weight:700;font-size:34px;color:#4f46e5;margin-bottom:20px}[data-sky=night] #when{color:#a9a5ff}
#logo{display:none;margin-bottom:44px}#logo svg{display:block}.end #logo{display:block}h1{margin:0;font-weight:700;font-size:80px;line-height:1.1;letter-spacing:-.02em;text-wrap:balance}p{margin:26px 0 0;font-size:38px;line-height:1.4;opacity:.78;text-wrap:pretty}
.tall h1{font-size:66px}.tall p{font-size:36px;margin-top:18px}.tall #when{font-size:32px;margin-bottom:12px}
#phone{position:absolute;left:${STAGE.left}px;top:${STAGE.top}px;width:${PHONE.width}px;height:${PHONE.height}px;transform-origin:0 0;transform:scale(${STAGE.scale});border-radius:38px;box-shadow:0 0 0 9px #1b1b22,0 30px 70px rgb(20 18 50/.35);overflow:hidden;background:#fff;transition:opacity .6s}
iframe{border:0;width:100%;height:100%;display:block}
.card #phone{opacity:0}.card.wide #say{width:1660px}.card.tall #say{height:1780px}.card h1{font-size:104px}.card.tall h1{font-size:88px}
#dot{position:absolute;pointer-events:none;z-index:9;width:58px;height:58px;margin:-29px;border-radius:50%;background:rgb(79 70 229/.32);border:3px solid rgb(79 70 229/.85);opacity:0;transition:left .5s cubic-bezier(.3,0,.2,1),top .5s cubic-bezier(.3,0,.2,1),opacity .25s,transform .15s}
#dot.on{opacity:1}#dot.down{transform:scale(.72);background:rgb(79 70 229/.6)}
</style><body class="${shape} card" data-sky="dawn"><div id="say" class="off"><div id="logo">${markSvg({ w: 220, h: 220, frac: TILE, shape: 'rounded' })}</div><div id="when"></div><h1></h1><p></p></div><div id="phone"><iframe src="/"></iframe></div><div id="dot"></div>`;

// Every sound the app starts is written down, to be laid under the film afterwards.
const listen = () => {
  const log = (window.top.__sounds ??= []);
  const play = HTMLMediaElement.prototype.play;
  const known = new WeakSet();
  HTMLMediaElement.prototype.play = function () {
    if (!known.has(this)) {
      known.add(this);
      this.addEventListener('playing', () => log.push({ on: Date.now(), from: this.currentTime, src: this.currentSrc, loop: this.loop, muted: this.muted, rate: this.playbackRate }));
      const off = () => {
        const last = log.findLast((s) => s.src === this.currentSrc && !s.off);
        if (last) last.off = Date.now();
      };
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

(async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-film-'));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: STAGE.width, height: STAGE.height }, hasTouch: true, serviceWorkers: 'block' });
  await context.addInitScript((seed) => {
    if (window.top !== window && !sessionStorage.seeded) {
      localStorage.clear();
      for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.seeded = '1';
    }
  }, SEED);
  await context.addInitScript(listen);
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  await page.route('**/film.html', (route) => route.fulfill({ body: stage, contentType: 'text/html' }));
  await page.goto(`${APP}film.html`);
  const app = page.frameLocator('iframe');
  await app.locator('[data-ayat="1"] .ayat-arabic').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);

  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = path.join(work, `${frames.length}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, at: metadata.timestamp * 1000 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: STAGE.width, maxHeight: STAGE.height });

  const wait = (seconds) => page.waitForTimeout(seconds * 1000);
  const say = async (when, title, text, { sky, card = false, end = false } = {}) => {
    await page.evaluate(() => { document.querySelector('#say').classList.add('off'); document.querySelector('#dot').classList.remove('on'); });
    await wait(0.4);
    // The app is on Auto, so it goes dark at night with the phone.
    if (sky) await page.emulateMedia({ colorScheme: sky === 'night' ? 'dark' : 'light' });
    await page.evaluate(([w, t, x, s, c, e]) => {
      document.querySelector('#when').textContent = w;
      document.querySelector('h1').textContent = t;
      document.querySelector('p').textContent = x;
      if (s) document.body.dataset.sky = s;
      document.body.classList.toggle('card', c);
      document.body.classList.toggle('end', e);
      document.querySelector('#say').classList.remove('off');
    }, [when, title, text, sky, card, end]);
    await wait(1.1);
  };
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  const tap = async (target, { hold = 0.09, after = 0.9 } = {}) => {
    const locator = typeof target === 'string' ? app.locator(target).first() : target;
    await locator.waitFor({ state: 'attached' });
    // Once it has stopped moving: a sheet slides up with its buttons.
    const box = await locator.evaluate(async (el) => {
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
    const at = { x: STAGE.left + box.x * STAGE.scale, y: STAGE.top + box.y * STAGE.scale };
    const dot = (fn) => page.evaluate(([f, a]) => { const d = document.querySelector('#dot'); if (f === 'to') { d.style.left = `${a.x}px`; d.style.top = `${a.y}px`; d.classList.add('on'); } else d.classList.toggle('down', f === 'down'); }, [fn, at]);
    await dot('to');
    await wait(0.6);
    await dot('down');
    await touch('touchStart', at);
    await wait(hold);
    await touch('touchEnd');
    await wait(0.1);
    await dot('up');
    await wait(after);
  };
  const button = (name) => app.getByRole('button', { name }).first();
  const word = (ayah, n) => `.mushaf-ayah[data-surah="67"][data-ayah="${ayah}"] [data-word="${n}"]`;
  const ayah = (n) => `.mushaf-ayah[data-surah="67"][data-ayah="${n}"] .w`;
  const playing = (on) => app.locator(`[data-tour="play"][data-state="${on ? 'playing' : 'idle'}"]`).waitFor({ timeout: 30000 });

  await say('', 'Maryam wants to know Surah Al-Mulk by heart.', 'She has ten quiet minutes after Fajr, and a phone.', { sky: 'dawn', card: true });
  await wait(2.6);

  await say('Monday, after Fajr', 'She opens the surah', 'By name, by number or by its meaning.', { sky: 'dawn' });
  await tap('#surah');
  await tap('.surah-search', { after: 0.2 });
  for (const key of 'mulk') { await page.keyboard.type(key); await wait(0.16); }
  await wait(0.6);
  await tap(app.getByRole('option', { name: /Al-Mulk/ }), { after: 1.4 });

  await say('Monday, after Fajr', 'In the mushaf she grew up with', 'Madinah or IndoPak, in the colours of the printed page.');
  await tap('.player-controls [data-tour="text"]');
  await tap(app.getByText('Mushaf pages', { exact: true }));
  await tap(app.getByText('Madinah mushaf, 15 lines'), { after: 0.5 });
  await tap(app.locator('[data-tour="palettes"] label').nth(1), { after: 0.8 });
  await tap(button('Done'), { after: 2 });

  await say('Monday, after Fajr', 'With a voice she loves', 'She picks her reciter from the list.');
  await tap('[data-tour="reciter"]', { after: 1.2 });
  await tap(app.getByText('Mahmoud Al-Husary').first(), { after: 1 });

  await say('Monday, after Fajr', 'Five ayahs for this week', 'She taps the first one, then the last.');
  await tap(ayah(1));
  await tap(ayah(5), { after: 1.4 });
  await app.locator('[data-tour="chip"]', { hasText: 'Ayahs 1–5' }).waitFor();

  await say('Monday, after Fajr', 'Each ayah, three times', 'Then all five again, until she stops it.');
  await tap('[data-tour="repeat"]');
  await tap(button('More each ayah'), { after: 0.3 });
  await tap(button('More each ayah'), { after: 0.5 });
  await tap(app.getByRole('radio', { name: /Until I stop/ }), { after: 0.8 });
  await tap(button('Done'), { after: 0.8 });

  await say('Monday, on the way to work', 'She listens as she goes', 'It keeps playing with the phone locked in her pocket.', { sky: 'day' });
  await tap('.player-play button', { after: 0 });
  await playing(true);
  // To the end of the ayah, never cut in the middle.
  await app.getByText(/2 of 3/).first().waitFor({ timeout: 40000 }).catch(() => console.log('no second round seen'));
  await tap('.player-play button');

  await say('Tuesday', 'A few words keep slipping', 'So she loops only those, and nothing else.');
  await tap(ayah(2));
  await tap('[data-tour="words"]');
  await tap(word(2, 4));
  await tap(word(2, 6), { after: 0.8 });
  await tap('.player-play button', { after: 0 });
  await playing(true);
  await wait(9);
  await tap(button(/^Clear/), { after: 0.8 });

  await say('Wednesday night', 'Now from memory', 'Memorize hides the page. She recites, then taps to check.', { sky: 'night' });
  await tap(app.getByRole('button', { name: 'Memorize', exact: true }), { after: 1.6 });
  await tap(ayah(1), { after: 1.2 });
  await tap('[data-tour="markbar"] button:has-text("Memorized")', { after: 1.2 });

  await say('Wednesday night', 'She marks what went wrong', 'A word, one letter, or a single haraka.');
  await tap(ayah(2), { after: 1 });
  await tap(word(2, 6), { hold: 0.8, after: 1.4 });
  await tap(app.locator('.mistake-panel [aria-labelledby="mistake-letters"] button').nth(1), { after: 1.2 });
  await tap(app.locator('.mistake-panel').getByRole('button', { name: 'Done' }), { after: 1 });

  await say('Thursday', 'And knows what to revise', 'Every weak ayah, from every surah, in one list.', { sky: 'day' });
  await tap(button(/^To revise in all surahs/), { after: 3 });
  await tap(button('Done'), { after: 0.5 });

  await say('Friday', 'Her week is planned', 'Al-Kahf on Fridays, any juz, or a playlist of her own.');
  await tap('[data-tour="playlists"]', { after: 3.2 });
  await tap(button('Done'), { after: 0.5 });

  await say('Before a trip', 'It works without internet', 'She saves the recitation on her phone first.');
  await tap('[data-tour="offline"]', { after: 3 });
  await tap(button('Done'), { after: 0.5 });

  await say('Hifz Helper', 'Which surah will you start with?', 'On Google Play, and at quran.azizali.com', { sky: 'dawn', card: true, end: true });
  await wait(4);

  const end = Date.now();
  await cdp.send('Page.stopScreencast');
  const sounds = await page.evaluate(async () => {
    const read = (blob) => new Promise((done) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
    const list = (window.__sounds ?? []).filter((s) => window.__blobs[s.src]);
    return Promise.all(list.map(async (s) => ({ ...s, data: await read(window.__blobs[s.src]) })));
  });
  await browser.close();

  // ─── The film ───
  const start = frames[0].at;
  const list = path.join(work, 'frames.txt');
  fs.writeFileSync(list, frames.map(({ file, at }, i) => `file '${file}'\nduration ${(Math.max(1, (frames[i + 1]?.at ?? end) - at) / 1000).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`);
  const length = (end - start) / 1000;
  const inputs = [];
  const filters = [];
  sounds.forEach((sound, i) => {
    const file = path.join(work, `sound${i}`);
    fs.writeFileSync(file, Buffer.from(sound.data, 'base64'));
    const lasts = ((sound.off ?? end) - sound.on) / 1000;
    if (lasts < 2) return; // the start of a round that is paused at once
    if (sound.loop) inputs.push('-stream_loop', '-1');
    inputs.push('-i', file);
    const n = inputs.filter((a) => a === '-i').length;
    filters.push(`[${n}:a]atrim=start=${sound.from}:duration=${lasts},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=${Math.max(0, lasts - 0.25)}:d=0.25,adelay=${Math.max(0, Math.round(sound.on - start))}:all=1[s${n}]`);
  });
  console.log(`${shape}: ${frames.length} frames, ${length.toFixed(1)} s, sounds:`, sounds.map(({ on, off, loop, from }) => ({ at: ((on - start) / 1000).toFixed(1), lasts: (((off ?? end) - on) / 1000).toFixed(1), loop, from })));
  const names = filters.map((f) => f.match(/\[s\d+\]$/)[0]).join('');
  const audio = filters.length
    ? ['-filter_complex', `${filters.join(';')};${names}amix=inputs=${filters.length}:normalize=0,apad[a]`, '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '160k']
    : [];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, ...inputs, ...audio, '-t', length.toFixed(2), '-r', '30', '-vf', 'fps=30,tpad=stop_mode=clone:stop_duration=8,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(work, { recursive: true, force: true });
})();
