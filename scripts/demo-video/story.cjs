// What happens in the demo video: the scenes in order, with their words, narration and camera.
//
// Times are seconds. `clip` pairs a moment in the scene with a moment in the filmed clip.
// A camera key puts the phone's point `on` at the stage's `phone` point, enlarged by `zoom`.
// Recitation is never sped up, talked over, or given a sound effect.

/** The clip's time at each scene time: setting up runs at `pace`, the recitation in real time. */
const thenRealTime = (from, ready, to, pace) => {
  const setUp = (ready - from) / pace;
  return { clip: [[0, from], [setUp, ready], [setUp + to - ready, to]], length: setUp + to - ready };
};

const ROW = { ayah: [195, 225], words: [195, 412] };

/** @param {Record<string, any>} clips each filmed clip's clip.json */
function story(clips) {
  const { reader, ayah, words, memorize, week } = clips;
  const rounds = ayah.sounds.slice(0, 3);
  const ayahEnd = rounds.at(-1).at + rounds.at(-1).length;
  const ayahRun = thenRealTime(ayah.marks.start + 0.15, ayah.marks.ready + 0.2, ayahEnd + 0.35, 1.25);

  // The words loop as one recording of 4 rounds; the film stops in the pause after the third.
  const loop = words.sounds[0];
  const round = loop.seconds / 4;
  const wordsEnd = loop.at + round * 3 - 0.45;
  const wordsRun = thenRealTime(words.marks.start + 0.15, words.marks.ready + 0.2, wordsEnd, 1);

  const inScene = (run, clipTime) => {
    const [, [readyAt, ready]] = run.clip;
    return readyAt + clipTime - ready;
  };
  const ayahRounds = rounds.map((r) => inScene(ayahRun, r.at));
  const wordRounds = [0, 1, 2].map((i) => inScene(wordsRun, loop.at + round * i));

  return [
    { name: 'hook', theme: 'navy', length: 4, big: true, title: ['That one ayah', 'that just', 'won’t stick.'], falls: 2, voice: [['hook', 0.35]] },
    { name: 'meet', theme: 'yellow', length: 2.7, logo: true, big: true, title: ['Hifz Helper'], voice: [['meet', 0.5]] },
    {
      name: 'reader', theme: 'white', title: ['Your mushaf.', 'Your reciter.'], sub: 'Real mushaf pages and 17 reciters.', length: 4.3,
      voice: [['reader', 0.4]],
      phones: [{ clip: 'reader', time: [[0, 0.9], [4.3, 5]], camera: [{ at: 0, on: [195, 460], zoom: 1.5, ry: -24, rx: 8 }, { at: 1.6, on: [195, 422], zoom: 1.2, ry: -10 }, { at: 4.3, on: [195, 422], zoom: 1.26, ry: 8 }] }],
    },
    {
      name: 'ayah', theme: 'yellow', title: ['Ayah', 'repeat'], sub: 'Hear one ayah as many times as you need.', length: ayahRun.length,
      voice: [['ayah', 0.35]],
      phones: [{
        clip: 'ayah', time: ayahRun.clip, ring: { box: [4, 188, 382, 84], at: ayahRounds },
        camera: [
          { at: 0, on: [195, 422], zoom: 1.2, ry: -18, rx: 6 },
          { at: 0.7, on: ROW.ayah, zoom: 2.1, ry: -7 },
          { at: 1.9, on: ROW.ayah, zoom: 2.1, ry: -7 },
          { at: 2.7, on: [195, 600], zoom: 1.9, ry: 7 },
          { at: ayahRounds[0] - 1, on: [195, 640], zoom: 1.9, ry: 7 },
          { at: ayahRounds[0], on: ROW.ayah, zoom: 2.5 },
          { at: ayahRun.length, on: ROW.ayah, zoom: 2.62 },
        ],
      }],
      counter: { at: ayahRounds, lasts: rounds.map((r) => r.length), of: 3 },
      recite: rounds.map((r, i) => ({ clip: 'ayah', file: r.file, from: 0, length: r.length, at: ayahRounds[i] })),
    },
    { name: 'still', theme: 'white', length: 2.3, big: true, title: ['Still tripping', 'on one phrase?'], voice: [['still', 0.3]] },
    {
      name: 'words', theme: 'navy', title: ['Word', 'repeat'], sub: 'Loop only the words that slip.', length: wordsRun.length,
      voice: [['words', 0.35]],
      phones: [{
        clip: 'words', time: wordsRun.clip, ring: { box: [219, 383, 106, 46], at: wordRounds },
        camera: [
          { at: 0, on: [195, 422], zoom: 1.2, ry: 18, rx: 6 },
          { at: 0.8, on: [195, 500], zoom: 1.5, ry: 8 },
          { at: 1.9, on: [195, 500], zoom: 1.5, ry: 8 },
          { at: 2.5, on: ROW.words, zoom: 2.4, ry: -5 },
          { at: 4.1, on: ROW.words, zoom: 2.4, ry: -5 },
          { at: wordRounds[0] - 0.45, on: [195, 640], zoom: 1.9 },
          { at: wordRounds[0] + 0.25, on: ROW.words, zoom: 2.5 },
          { at: wordsRun.length, on: ROW.words, zoom: 2.62 },
        ],
      }],
      counter: { at: wordRounds, lasts: [round, round, round - 0.5], of: Infinity },
      recite: [{ clip: 'words', file: loop.file, from: 0, length: wordsEnd - loop.at, at: wordRounds[0] }],
    },
    {
      name: 'both', split: true, length: 4.6, voice: [['both', 0.45]],
      phones: [
        { clip: 'ayah', side: 0, label: 'The whole ayah', time: [[0, rounds[0].at + 0.2], [4.6, rounds[0].at + 4.8]], ring: { box: [4, 188, 382, 84], at: [0.9, 2.1, 3.3] } },
        { clip: 'words', side: 1, label: 'Just a few words', time: [[0, loop.at + 0.2], [4.6, loop.at + 4.8]], ring: { box: [219, 383, 106, 46], at: [1.5, 2.7, 3.9] } },
      ],
    },
    {
      name: 'memorize', theme: 'white', title: ['Hide it.', 'Recite it.'], sub: 'Then mark what slipped, down to one letter.', length: 7.4,
      voice: [['hide', 0.35], ['mark', 3.9]],
      phones: [{
        clip: 'memorize', time: [[0, memorize.marks.start], [7.4, memorize.marks.start + 7.6]],
        camera: [
          { at: 0, on: [195, 422], zoom: 1.2, ry: -18, rx: 6 },
          { at: 1.5, on: [195, 440], zoom: 1.6, ry: -6 },
          { at: 3.3, on: [195, 470], zoom: 1.75 },
          { at: 4.6, on: [195, 600], zoom: 1.9, ry: 5 },
          { at: 7.4, on: [195, 610], zoom: 2, ry: 5 },
        ],
      }],
    },
    {
      name: 'week', theme: 'yellow', title: ['Plan it.', 'Save it.'], sub: 'Playlists for your week, and surahs offline.', length: 4.6,
      voice: [['week', 0.4]],
      phones: [{
        clip: 'week', time: [[0, 0.1], [4.6, week.marks.offline + 1.9]],
        camera: [{ at: 0, on: [195, 422], zoom: 1.2, ry: 18, rx: 6 }, { at: 1.3, on: [195, 330], zoom: 1.6, ry: 5 }, { at: 2.6, on: [195, 330], zoom: 1.6, ry: 5 }, { at: 3.4, on: [195, 560], zoom: 1.55, ry: -6 }, { at: 4.6, on: [195, 570], zoom: 1.62, ry: -6 }],
      }],
    },
    { name: 'end', theme: 'navy', length: 5.2, logo: true, big: true, title: ['Start with', 'one ayah.'], sub: 'Hifz Helper on Google Play and quran.azizali.com', voice: [['end', 0.5]] },
  ];
}

/** Read aloud by narrate.py. */
const NARRATION = {
  hook: 'You know the one. That ayah that just won’t stick.',
  meet: 'Meet Hifz Helper.',
  reader: 'Your mushaf. Your favorite reciter.',
  ayah: 'Ayah repeat. Tap the ayah. Choose how many times. And listen.',
  still: 'Still tripping on one phrase?',
  words: 'Word repeat. Tap the first word, then the last. It loops just those.',
  both: 'The whole ayah. Or just a few words. Until it sticks.',
  hide: 'Then hide the page, and recite from memory.',
  mark: 'Mark what slipped, down to a single letter.',
  week: 'Plan your week. And save it for offline.',
  end: 'Hifz Helper. Start with one ayah.',
};

module.exports = { NARRATION, story };
