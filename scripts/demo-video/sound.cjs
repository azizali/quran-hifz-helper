// The film's sound: narration, the recitation as the app played it, and the quiet sounds of taps and turning pages.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const RATE = 48000;

/** Any audio file as one channel of samples. */
const decode = (file) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
};

const make = (seconds, at) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE));
/** Steady noise, the same on every run. */
const noise = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 1073741823.5 - 1;
};

/** Noise between two pitches (Hz), shaped by `loud`, which gives the loudness at each moment. */
const rustle = (seconds, seed, low, high, loud) => {
  const next = noise(seed);
  const k = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / RATE);
  let [a, b, c] = [0, 0, 0];
  return make(seconds, (t) => {
    a += k(high) * (next() - a);
    b += k(high) * (a - b);
    c += k(low) * (b - c);
    return (b - c) * loud(t);
  });
};

// A fingertip on glass: dull and short, with no note to it.
const tap = rustle(0.07, 11, 90, 900, (t) => Math.min(1, t * 900) * Math.exp(-t * 85) * 0.5);

// A mushaf page turning: it lifts, brushes past, and settles.
const page = (() => {
  const grain = noise(23);
  let [crackle, target] = [1, 1];
  return rustle(0.62, 5, 500, 3600, (t) => {
    if (grain() > 0.992) target = 0.45 + 0.55 * Math.abs(grain());
    crackle += 0.004 * (target - crackle);
    const lift = Math.exp(-(((t - 0.16) / 0.085) ** 2));
    const settle = 0.5 * Math.exp(-(((t - 0.4) / 0.07) ** 2));
    return (lift + settle) * crackle * 0.19;
  });
})();

/** Brings speech to one loudness, measured over the parts that aren't silent. */
const level = (samples, target) => {
  let sum = 0;
  let count = 0;
  for (const x of samples) if (Math.abs(x) > 0.01) { sum += x * x; count++; }
  const gain = target / Math.sqrt(sum / Math.max(1, count));
  return samples.map((x) => x * gain);
};

/** When a scene's clip reaches `clipTime`, in scene time. */
const sceneTime = (pairs, clipTime) => {
  for (let i = 1; i < pairs.length; i++) {
    const [[a, x], [b, y]] = [pairs[i - 1], pairs[i]];
    if (clipTime >= x && clipTime <= y) return a + ((clipTime - x) / (y - x)) * (b - a);
  }
  return null;
};

/** Mixes the whole film and writes it as raw samples. */
function mix({ scenes, clips, length, clipDir, voiceDir, out }) {
  const film = new Float32Array(Math.ceil(length * RATE));
  const lay = (samples, at) => {
    const first = Math.round(at * RATE);
    for (let i = 0; i < samples.length && first + i < film.length; i++) if (first + i >= 0) film[first + i] += samples[i];
  };
  const spoken = [];
  const recited = [];
  scenes.forEach((scene, i) => {
    if (i) lay(page, scene.at - 0.02);
    for (const [name, at] of scene.voice ?? []) {
      const voice = level(decode(`${voiceDir}/${name}.flac`), 0.13);
      lay(voice, scene.at + at);
      spoken.push([name, scene.at + at, scene.at + at + voice.length / RATE]);
    }
    for (const r of scene.recite ?? []) {
      const sound = level(decode(`${clipDir}/${r.clip}/${r.file}`).slice(Math.round(r.from * RATE), Math.round((r.from + r.length) * RATE)), 0.13);
      lay(sound, scene.at + r.at);
      recited.push([r.file, scene.at + r.at, scene.at + r.at + r.length]);
    }
    if (scene.split) return;
    for (const phone of scene.phones ?? [])
      for (const { at } of clips[phone.clip].taps) {
        const t = sceneTime(phone.time, at);
        if (t !== null && t < scene.length) lay(tap, scene.at + t);
      }
  });
  // Nobody talks over the recitation.
  for (const [name, a, b] of spoken) for (const [, c, d] of recited) if (a < d && b > c) throw new Error(`The narration "${name}" runs into the recitation (${a.toFixed(1)}–${b.toFixed(1)} s, ${c.toFixed(1)}–${d.toFixed(1)} s)`);
  spoken.forEach(([name, a], i) => { if (i && a < spoken[i - 1][2]) throw new Error(`The narration "${name}" starts before the last line ends`); });
  fs.writeFileSync(out, Buffer.from(film.buffer));
  return { spoken, recited };
}

module.exports = { RATE, mix };
