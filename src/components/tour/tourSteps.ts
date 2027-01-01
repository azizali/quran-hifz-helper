/** The parts of the tour, in the order a new reader needs them. */
export const TOUR_PARTS = ["Read", "Listen", "Words", "Memorize", "Plan"] as const;
export type TourPart = (typeof TOUR_PARTS)[number];

export type TourStep = {
  title: string;
  text: string;
  /** None for the welcome and the last card. */
  part?: TourPart;
  /** What it is about, lit up on the screen. Several are lit as one. None: the card stands alone. */
  targets?: string[];
  /** What the reader is asked to do. The tour goes on by itself once this turns true. */
  done?: () => boolean;
  /** What is lit can be tried, for as long as the reader likes, before Next. */
  canTry?: boolean;
  /** It is about an open sheet: it goes on when the reader closes that, and any other step closes the sheet. */
  inSheet?: boolean;
  /** Left out unless this holds, beside its targets being on the screen. */
  when?: () => boolean;
  /** The recitation is paused as this step opens. */
  quiet?: boolean;
};

const at = (...names: string[]) => names.map((name) => `[data-tour="${name}"]`);
const sheet = (name: string) => `[data-sheet="${name}"]`;
const shows = (selector: string) => document.querySelector(selector) !== null;

const AYAT = "[data-ayat-list]";
const CHOOSING = "[data-choosing]";
// On mushaf pages the ayah itself has no box, only its words do.
const CHOOSING_WORDS = [CHOOSING, `${CHOOSING} [data-word]`];
const showsPages = () => shows(at("mushafs")[0]);
const isPlaying = () => shows('[data-tour="play"][data-state="playing"]');
const isMemorizing = () => shows('[data-tour="mode"][data-mode="memorize"]');

/**
 * The reader does each thing in the real app, so what they choose on the way
 * (a surah, a mushaf, a reciter) is how they find the app afterwards.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to Hifz Helper",
    text: "Let’s set it up together. You tap the real buttons, and what you choose is kept. It takes a few minutes, and you can skip any part.",
  },

  {
    part: "Read",
    title: "Open the surahs",
    text: "Tap the surah’s name.",
    targets: at("surah"),
    done: () => shows(sheet("surahs")),
  },
  {
    part: "Read",
    title: "Pick a surah",
    text: "Scroll, or search by name, number or meaning. A short one like Al-Ikhlas is good to try things on.",
    targets: [sheet("surahs")],
    inSheet: true,
  },
  {
    part: "Read",
    title: "Make the page yours",
    text: "Tap here for everything about how the Quran looks.",
    targets: at("text"),
    done: () => shows(sheet("text")),
  },
  {
    part: "Read",
    title: "Try a printed mushaf",
    text: "Tap Mushaf pages to read page by page, as on paper.",
    targets: at("layouts"),
    inSheet: true,
    done: showsPages,
  },
  {
    part: "Read",
    title: "Pick your mushaf",
    text: "Choose the one you know. Your memory of where a line sits on the page stays the same.",
    targets: at("mushafs"),
    inSheet: true,
  },
  {
    part: "Read",
    title: "Pick its colour",
    text: "Gold, green, sepia and more, after well-known prints. You see it on the page once this closes.",
    targets: at("palettes"),
    inSheet: true,
  },
  {
    part: "Read",
    title: "Pages, or ayah by ayah?",
    text: "Keep the pages, or go back to ayah by ayah, which has a translation, three scripts and tajweed colours.",
    targets: at("layouts"),
    inSheet: true,
    when: showsPages,
  },
  {
    part: "Read",
    title: "Pick your script",
    text: "Tajweed colours are under Uthmani. Text size and translation are just below.",
    targets: at("scripts"),
    inSheet: true,
  },
  {
    part: "Read",
    title: "Light or dark",
    text: "Dark is easier on the eyes at night. Auto follows your device.",
    targets: at("appearance"),
    inSheet: true,
  },

  {
    part: "Listen",
    title: "See the reciters",
    text: "Tap here to choose whose voice you learn from.",
    targets: at("reciter"),
    done: () => shows(sheet("reciters")),
  },
  {
    part: "Listen",
    title: "Pick a reciter",
    text: "Tap a name. The pin keeps your favourites at the top.",
    targets: [sheet("reciters")],
    inSheet: true,
  },
  {
    part: "Listen",
    title: "Choose where to start",
    text: "Tap an ayah.",
    targets: [AYAT],
    quiet: true,
    done: () => shows(at("words")[0]),
  },
  {
    part: "Listen",
    title: "Now where to stop",
    text: "Tap a later ayah, and the two make a range. From and To at the top do the same.",
    targets: [AYAT],
    when: () => shows(at("words")[0]),
    done: () => !shows(at("words")[0]),
  },
  {
    part: "Listen",
    title: "Listen",
    text: "Tap Play. This needs the internet, unless the surah is saved on your device.",
    targets: at("play"),
    done: isPlaying,
  },
  {
    part: "Listen",
    title: "It follows along",
    text: "Lock your phone and it keeps going. While it plays, a tap on an ayah jumps there. Tap Pause when you are ready.",
    targets: at("playback", "play"),
    when: isPlaying,
    done: () => !isPlaying(),
  },
  {
    part: "Listen",
    title: "Set the speed",
    text: "This makes the recitation faster, which helps when you revise what you already know.",
    targets: at("speed"),
  },
  {
    part: "Listen",
    title: "Repeat until it stays",
    text: "Tap the loop.",
    targets: at("repeat"),
    quiet: true,
    done: () => shows(sheet("repeat")),
  },
  {
    part: "Listen",
    title: "Set your repeats",
    text: "Try each ayah 3 times. The whole range can repeat too, even until you stop it.",
    targets: [sheet("repeat")],
    inSheet: true,
  },

  {
    part: "Words",
    title: "Stuck on a few words?",
    text: "You can loop just those. Tap the ayah they are in.",
    targets: [AYAT],
    quiet: true,
    done: () => shows(at("words")[0]),
  },
  {
    part: "Words",
    title: "Go into the ayah",
    text: "Tap Words.",
    targets: at("words"),
    done: () => shows(CHOOSING),
  },
  {
    part: "Words",
    title: "Tap the first word",
    text: "The loop starts from this word.",
    targets: CHOOSING_WORDS,
    done: () => shows('[data-chosen="start"]'),
  },
  {
    part: "Words",
    title: "Tap the last word",
    text: "Tap the same word again to hear it alone.",
    targets: CHOOSING_WORDS,
    when: () => shows('[data-chosen="start"]'),
    done: () => shows('[data-chosen="in"]'),
  },
  {
    part: "Words",
    title: "Hear them on a loop",
    text: "Tap Play. Only those words repeat, until you pause.",
    targets: at("play"),
    when: () => shows(CHOOSING),
    done: isPlaying,
  },
  {
    part: "Words",
    title: "Back to whole ayahs",
    text: "Listen for as long as you like, then tap Clear.",
    targets: at("chip"),
    when: () => shows(CHOOSING),
    done: () => !shows(CHOOSING),
  },

  {
    part: "Memorize",
    title: "Test yourself",
    text: "Tap Memorize, and the ayahs are hidden.",
    targets: at("mode"),
    quiet: true,
    done: isMemorizing,
  },
  {
    part: "Memorize",
    title: "Recite, then check",
    text: "Recite an ayah from memory, then tap it to see if you were right.",
    targets: [AYAT],
    when: isMemorizing,
    done: () => shows('[data-tour="show-all"][data-shown], [data-tour="markbar"][data-shown]'),
  },
  {
    part: "Memorize",
    title: "Mark what went wrong",
    text: "Tap a word to mark it red, and again to clear it. Hold a word to mark one letter or haraka.",
    targets: [AYAT, ...at("mistake")],
    canTry: true,
    when: isMemorizing,
  },
  {
    part: "Memorize",
    title: "Keep a record",
    text: "Mark each ayah Memorized or Revise. These are your real marks, so leave them if you are only looking.",
    targets: [AYAT, ...at("markbar")],
    canTry: true,
    when: isMemorizing,
  },
  {
    part: "Memorize",
    title: "See how far you are",
    text: "These counts are for this surah, and open a way to mark all of it at once. The ↻ button appears when you have ayahs to revise, and lists them from every surah.",
    targets: at("summary"),
  },
  {
    part: "Memorize",
    title: "Back to reading",
    text: "Tap Read, and every ayah shows again. Your marks are kept.",
    targets: at("mode"),
    when: isMemorizing,
    done: () => !isMemorizing(),
  },

  {
    part: "Plan",
    title: "Play several surahs",
    text: "Tap Playlist.",
    targets: at("playlists"),
    done: () => shows(sheet("playlists")),
  },
  {
    part: "Plan",
    title: "Plan your week",
    text: "Use a ready-made list or any juz, or make your own and give it days of the week.",
    targets: [sheet("playlists")],
    inSheet: true,
  },
  {
    part: "Plan",
    title: "Keep your place",
    text: "The bookmark saves the ayahs you have chosen, to open again with one tap.",
    targets: at("bookmark"),
  },
  {
    part: "Plan",
    title: "Take it offline",
    text: "The cloud saves this surah’s recitation on your device, for a flight or a walk.",
    targets: at("offline"),
  },
  {
    part: "Plan",
    title: "More room to read",
    text: "This hides the controls. An arrow brings them back.",
    targets: at("focus"),
  },

  {
    title: "See this again any time",
    text: "Open this button and choose Take the tour, near the bottom. You can back up your marks there too.",
    targets: at("text"),
  },
];
