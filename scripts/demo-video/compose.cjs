// Builds the demo video from the filmed clips and the narration, frame by frame.
//
// usage: node compose.cjs <wide|tall> <work dir> <out.mp4>
//        node compose.cjs <wide|tall> <work dir> <out dir> 1.5 4 20    stills at those seconds
//        node compose.cjs <wide|tall> <work dir> <out.mp4> --sound film.mp4    a new sound for a film already drawn
// The work dir holds clips/. To fill it, with a dev server on port 5288 and the internet:
//   node film.cjs <clip> <work dir>/clips/<clip>     for each of CLIPS
// The narration is kept in voice/. To change it, edit NARRATION in story.cjs, then:
//   node -p 'JSON.stringify(require("./story.cjs").NARRATION)' > lines.json
//   python narrate.py lines.json <out dir>
// Needs ffmpeg.
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { CLIPS } = require('./film.cjs');
const { mix, RATE } = require('./sound.cjs');
const { story } = require('./story.cjs');
const { TILE, markSvg } = require('../mark.cjs');

const [, , shape = 'wide', work, out, ...stills] = process.argv;
const drawn = stills[0] === '--sound' ? stills[1] : null;
const FPS = 30;
const WORKERS = 4;
const SHAPE = {
  wide: { name: 'wide', width: 1920, height: 1080, phone: [1330, 540], zoom: 1, split: { y: 625, zoom: 0.98 } },
  tall: { name: 'tall', width: 1080, height: 1920, phone: [540, 1220], zoom: 1.03, split: { y: 1060, zoom: 1.16 } },
}[shape];

const clipDir = path.join(work, 'clips');
const clips = Object.fromEntries(Object.keys(CLIPS).map((name) => [name, JSON.parse(fs.readFileSync(path.join(clipDir, name, 'clip.json')))]));
for (const sound of clips.words.sounds) sound.seconds = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(clipDir, 'words', sound.file)]);
let length = 0;
const scenes = story(clips).map((scene) => {
  const at = length;
  length += scene.length;
  return { ...scene, at };
});
const total = Math.round(length * FPS);

async function openStage(browser) {
  const page = await browser.newPage({ viewport: { width: SHAPE.width, height: SHAPE.height } });
  page.on('pageerror', (error) => { throw error; });
  await page.route('http://film/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const file = pathname === '/' ? path.join(__dirname, 'stage.html')
      : pathname === '/outfit.woff2' ? require.resolve('@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2')
        : path.join(work, pathname);
    return route.fulfill({ path: file });
  });
  await page.goto('http://film/');
  await page.evaluate((data) => window.build(data), {
    shape: SHAPE, scenes, clips, logo: markSvg({ w: 250, h: 250, frac: TILE, shape: 'rounded' }),
  });
  await page.evaluate(() => document.fonts.load('800 100px Outfit').then(() => document.fonts.ready));
  return page;
}

const picture = async (page, seconds) => {
  await page.evaluate((t) => window.draw(t), seconds);
  return page.screenshot({ type: 'jpeg', quality: 95 });
};

const COLOUR = ['-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];

/** One stretch of the film, on a page of its own. */
async function render(browser, first, last, file) {
  const page = await openStage(browser);
  const encoder = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', ...COLOUR, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-threads', '2', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((done, fail) => encoder.on('close', (code) => (code ? fail(new Error(`ffmpeg stopped with ${code}`)) : done())));
  for (let n = first; n < last; n++) {
    if (!encoder.stdin.write(await picture(page, n / FPS))) await new Promise((next) => encoder.stdin.once('drain', next));
  }
  encoder.stdin.end();
  await closed;
  await page.close();
}

/** Lays the film's sound under its picture. */
function addSound(picture, dir) {
  const sound = path.join(dir, 'sound.f32');
  mix({ scenes, clips, length: total / FPS, clipDir, voiceDir: path.join(__dirname, 'voice'), out: sound });
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...picture, '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', sound, '-map', '0:v', '-map', '1:a',
    '-c:v', 'copy', '-af', 'alimiter=limit=0.8:level=false,pan=stereo|c0=c0|c1=c0', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true });
  console.log(`${out}: ${length.toFixed(1)} s`);
}

(async () => {
  if (drawn) return addSound(['-i', drawn], fs.mkdtempSync(path.join(work, `${shape}-`)));
  const browser = await chromium.launch();
  try {
    if (stills.length) {
      const page = await openStage(browser);
      for (const t of stills) fs.writeFileSync(path.join(out, `${shape}-${t.padStart(5, '0')}.jpg`), await picture(page, +t));
      console.log(`${length.toFixed(1)} s:`, scenes.map((s) => `${s.name} ${s.at.toFixed(1)}`).join(', '));
      return;
    }
    const dir = fs.mkdtempSync(path.join(work, `${shape}-`));
    const parts = Array.from({ length: WORKERS }, (_, i) => path.join(dir, `${i}.mp4`));
    await Promise.all(parts.map((file, i) => render(browser, Math.round((total * i) / WORKERS), Math.round((total * (i + 1)) / WORKERS), file)));
    fs.writeFileSync(path.join(dir, 'parts.txt'), parts.map((file) => `file '${file}'`).join('\n'));
    addSound(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'parts.txt')], dir);
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
