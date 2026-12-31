export type TourStep = {
  title: string;
  text: string;
  /** What it is about, lit up on the screen. Several are lit as one. None: the card stands alone. */
  targets?: string[];
};

const at = (...names: string[]) => names.map((name) => `[data-tour="${name}"]`);

/** In the order a new reader needs them: read, listen, repeat, memorize, then the rest. */
export const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to Hifz Helper",
    text: "Read the Quran, listen to it, and memorize it. This short tour shows you what each button does.",
  },
  {
    title: "Choose what to read",
    text: "Pick a surah here. From and To narrow it to the ayahs you want to hear or learn.",
    targets: at("surah", "range"),
  },
  {
    title: "Or tap an ayah",
    text: "The first tap marks where Play starts, and a tap on a second ayah makes a range. While it plays, a tap jumps to that ayah.",
    targets: ["[data-ayat-list]"],
  },
  {
    title: "Listen",
    text: "Play recites the ayahs you chose. The buttons around it set the speed, the reciter and the repeats.",
    targets: at("play"),
  },
  {
    title: "Repeat to memorize",
    text: "Play each ayah several times in a row, the whole range several times, or keep it going until you stop it. To loop only a few words, tap an ayah, then Words.",
    targets: at("repeat"),
  },
  {
    title: "Recite from memory",
    text: "Memorize hides the ayahs. Recite one, then show it to check yourself. Mark it Memorized or Revise, and tap any word you got wrong. Hold the word to pick a letter or a haraka. Know the whole surah? Tap the counts to mark all of it. The ↻ button lists all you have to revise.",
    targets: at("mode"),
  },
  {
    title: "Play several surahs",
    text: "Line up surahs and passages for revision or daily recitation, and plan them for days of the week. Every juz is here too.",
    targets: at("playlists"),
  },
  {
    title: "Keep it for later",
    text: "The cloud saves the recitation on this device, to listen without internet. The bookmark saves the range you chose.",
    targets: at("offline", "bookmark"),
  },
  {
    title: "Make it comfortable",
    text: "Set the text size, a printed mushaf layout, the script, translation and dark mode. The button beside it hides the controls, for more room to read.",
    targets: at("text", "focus"),
  },
  {
    title: "See this again any time",
    text: "Open this button and choose Take the tour, at the bottom. You can back up your marks there too.",
    targets: at("text"),
  },
];
