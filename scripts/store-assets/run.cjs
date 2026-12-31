// Rebuilds every App Store and Google Play image in store-assets/ from the live app.
//
//   pnpm store-assets              everything
//   pnpm store-assets ios/iphone   one set (matched against the folder name)
//   pnpm store-assets extras       only the feature graphic and Play icon
//
// Set APP_URL to reuse a dev server that is already running; otherwise one is
// started on port 5288 and stopped at the end.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'store-assets');
const SHOTS = fs.mkdtempSync(path.join(os.tmpdir(), 'store-shots-'));
const filter = process.argv[2];

// Screens each slide uses (see SLIDES in compose.cjs). Phone is 440x902 @3,
// tablet is the 11" iPad layout at 834x1092 @2.
const SCENES = 'listen,repeat,memorize,mushaf,indopak,playlists,focusplay,text,words';
const DEVICES = [
  { dir: 'phone', args: ['440', '902', '3'] },
  { dir: 'tablet', args: ['834', '1092', '2'] },
];

const node = (script, args, env = {}) =>
  execFileSync(process.execPath, [path.join(__dirname, script), ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });

async function waitFor(url, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Dev server did not answer at ${url}`);
}

(async () => {
  let server;
  let appUrl = process.env.APP_URL;
  if (!appUrl) {
    appUrl = 'http://localhost:5288/';
    server = spawn('pnpm', ['exec', 'vite', '--port', '5288', '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  }
  try {
    await waitFor(appUrl);
    if (filter !== 'extras') {
      for (const d of DEVICES) {
        const dir = path.join(SHOTS, d.dir);
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Capturing ${d.dir} screens…`);
        node('capture.cjs', [dir, ...d.args, SCENES], { APP_URL: appUrl });
      }
    } else {
      // The feature graphic still shows two phone screens.
      const dir = path.join(SHOTS, 'phone');
      fs.mkdirSync(dir, { recursive: true });
      node('capture.cjs', [dir, ...DEVICES[0].args, 'listen,memorize'], { APP_URL: appUrl });
    }
    console.log('Composing store images…');
    node('compose.cjs', [OUT, ...(filter ? [filter] : [])], { SHOTS_DIR: SHOTS });
    node('overview.cjs', [OUT]);
    console.log(`Done. See ${path.relative(ROOT, path.join(OUT, 'preview-all.png'))}`);
  } finally {
    server?.kill();
    fs.rmSync(SHOTS, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
