import * as z from "zod/mini";
import type { Bookmark } from "../controls/libraryTypes";
import type { AyahStore, MemorizationStatus } from "../hooks/useMemorization";
import type { AyahMistakes } from "../memorize/mistakes";
import type { Playlist } from "../playlists/playlists";
import { bookmarksSchema, memorizationSchema, mistakesSchema, playlistsSchema, READERS_WORK_KEYS } from "../savedData";

/**
 * The backup file: everything the reader made, as JSON. It is checked with the
 * same schemas as the data on the device, so a damaged entry is left out and
 * the rest restored. Raise FORMAT_VERSION only when an older app would misread
 * the file; it then says that it needs an update.
 */
const APP = "hifz-helper";
const FORMAT_VERSION = 1;

export type ReadersWork = {
  bookmarks: Bookmark[];
  playlists: Playlist[];
  memorization: AyahStore<MemorizationStatus>;
  memorizationMistakes: AyahStore<AyahMistakes>;
};

const fileSchema = z.object({ app: z.literal(APP), version: z.int(), savedAt: z.int(), work: z.unknown() });

const workSchema = z.object({
  bookmarks: bookmarksSchema,
  playlists: playlistsSchema,
  memorization: memorizationSchema,
  memorizationMistakes: mistakesSchema,
}) as z.ZodMiniType<ReadersWork>;

// ─── What is on the device ───

const saved = <T>(key: (typeof READERS_WORK_KEYS)[number], schema: z.ZodMiniType<T>, empty: T): T => {
  const raw = localStorage.getItem(key);
  if (raw === null) return empty;
  try {
    return schema.parse(JSON.parse(raw));
  } catch (error) {
    console.warn(`Saved ${key} can't be read:`, error); // as the app itself, which shows none
    return empty;
  }
};

export const readSavedWork = (): ReadersWork => ({
  bookmarks: saved("bookmarks", bookmarksSchema, []),
  playlists: saved("playlists", playlistsSchema, []),
  memorization: saved("memorization", memorizationSchema, {}),
  memorizationMistakes: saved("memorizationMistakes", mistakesSchema, {}),
});

/** Saves all of it or none: when the device has no room, what was there is put back and this throws. */
export const writeSavedWork = (work: ReadersWork) => {
  const before = READERS_WORK_KEYS.map((key) => [key, localStorage.getItem(key)] as const);
  try {
    for (const key of READERS_WORK_KEYS) localStorage.setItem(key, JSON.stringify(work[key]));
  } catch (error) {
    // Emptied first, so that there is room for all of it again.
    for (const [key] of before) localStorage.removeItem(key);
    for (const [key, value] of before) if (value !== null) localStorage.setItem(key, value);
    throw error;
  }
  // What useLocalStorage listens to, so the marks on screen follow.
  for (const key of READERS_WORK_KEYS) window.dispatchEvent(new StorageEvent("local-storage", { key }));
};

// ─── Counting ───

const placesIn = (work: ReadersWork) => {
  const places = new Set<string>();
  for (const store of [work.memorization, work.memorizationMistakes]) {
    for (const [surah, ayat] of Object.entries(store)) for (const ayah of Object.keys(ayat)) places.add(`${surah}:${ayah}`);
  }
  return places;
};

export type WorkCounts = { ayat: number; bookmarks: number; playlists: number };

export const countWork = (work: ReadersWork): WorkCounts => ({
  ayat: placesIn(work).size,
  bookmarks: work.bookmarks.length,
  playlists: work.playlists.length,
});

export const isNone = ({ ayat, bookmarks, playlists }: WorkCounts) => ayat + bookmarks + playlists === 0;

const some = (count: number, one: string) => (count === 0 ? [] : [`${count} ${one}${count === 1 ? "" : "s"}`]);

/** "120 marked ayahs, 1 bookmark and 2 playlists". Empty when there are none. */
export const describeWork = ({ ayat, bookmarks, playlists }: WorkCounts) => {
  const parts = [...some(ayat, "marked ayah"), ...some(bookmarks, "bookmark"), ...some(playlists, "playlist")];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? "");
};

// ─── The file ───

/** Plain text, which every app takes when it is shared; browsers refuse to share a .json file. */
export const backupFileName = (now: Date) => {
  const two = (n: number) => String(n).padStart(2, "0");
  return `hifz-helper-backup-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.txt`;
};

export const createBackup = (work: ReadersWork, now: Date) =>
  JSON.stringify({ app: APP, version: FORMAT_VERSION, savedAt: now.getTime(), work });

export type Backup = { savedAt: number; work: ReadersWork; /** Entries in the file that could not be read. */ unreadable: number };
export type BackupReading = { ok: true; backup: Backup } | { ok: false; problem: string };

const NOT_A_BACKUP = "This is not a Hifz Helper backup. Choose the file that Back up made.";
const DAMAGED = "This backup is damaged and can't be read. Nothing was changed.";

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const rawWorkSchema = z.object({
  bookmarks: z.array(z.unknown()),
  playlists: z.array(z.unknown()),
  memorization: z.record(z.string(), z.unknown()),
  memorizationMistakes: z.record(z.string(), z.unknown()),
});

const countEntries = (value: unknown, depth: number): number => {
  if (depth === 0 || typeof value !== "object" || value === null) return 1;
  return Object.values(value).reduce<number>((sum, entry) => sum + countEntries(entry, depth - 1), 0);
};
/** Lists by entry, statuses by ayah and mistakes by word. */
const countAll = (work: z.infer<typeof rawWorkSchema>) =>
  countEntries(work.bookmarks, 1) +
  countEntries(work.playlists, 1) +
  countEntries(work.memorization, 2) +
  countEntries(work.memorizationMistakes, 3);

export const readBackup = (text: string): BackupReading => {
  const json = parseJson(text.replace(/^\uFEFF/, ""));
  const file = fileSchema.safeParse(json);
  if (!file.success) return { ok: false, problem: text.includes(`"${APP}"`) ? DAMAGED : NOT_A_BACKUP };
  if (file.data.version > FORMAT_VERSION) {
    return { ok: false, problem: "This backup was made by a newer version of Hifz Helper. Update the app, then try again." };
  }
  const raw = rawWorkSchema.safeParse(file.data.work);
  const work = workSchema.safeParse(file.data.work);
  if (!raw.success || !work.success) return { ok: false, problem: DAMAGED };
  const unreadable = countAll(raw.data) - countAll(work.data);
  return { ok: true, backup: { savedAt: file.data.savedAt, work: work.data, unreadable } };
};

// ─── Restoring ───

/** Whose version stays where the device and the backup disagree. */
export type Keep = "device" | "backup";

export type Merge = {
  work: ReadersWork;
  /** In the backup only. */
  added: WorkCounts;
  /** In both, but not the same. */
  different: { ayat: number; playlists: number };
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const rangeOf = ({ surahNumber, ayatRange }: Bookmark) => `${surahNumber}:${ayatRange.join("-")}`;

/** Adds a backup to what is on the device. Nothing of the device's is lost, except what `keep` gives to the backup. */
export const mergeWork = (device: ReadersWork, backup: ReadersWork, keep: Keep): Merge => {
  const added: WorkCounts = { ayat: 0, bookmarks: 0, playlists: 0 };
  const different = { ayat: 0, playlists: 0 };

  const ranges = new Set(device.bookmarks.map(rangeOf));
  const bookmarks = [...device.bookmarks];
  for (const bookmark of backup.bookmarks) {
    if (ranges.has(rangeOf(bookmark))) continue;
    ranges.add(rangeOf(bookmark));
    bookmarks.push(bookmark);
    added.bookmarks++;
  }

  const playlists = [...device.playlists];
  for (const playlist of backup.playlists) {
    const at = playlists.findIndex(({ id }) => id === playlist.id);
    if (at === -1) {
      playlists.push(playlist);
      added.playlists++;
    } else if (!same(playlists[at], playlist)) {
      different.playlists++;
      if (keep === "backup") playlists[at] = playlist;
    }
  }

  // An ayah's status and mistakes go together: mixed from two places they could contradict each other.
  const memorization = structuredClone(device.memorization);
  const memorizationMistakes = structuredClone(device.memorizationMistakes);
  const marked = placesIn(device);
  const put = <T,>(store: AyahStore<T>, surah: string, ayah: string, value: T | undefined) => {
    if (value !== undefined) (store[surah] ??= {})[ayah] = value;
    else if (store[surah]) delete store[surah][ayah];
  };
  for (const place of placesIn(backup)) {
    const [surah, ayah] = place.split(":");
    const theirs = [backup.memorization[surah]?.[ayah], backup.memorizationMistakes[surah]?.[ayah]] as const;
    if (!marked.has(place)) added.ayat++;
    else if (same(theirs, [memorization[surah]?.[ayah], memorizationMistakes[surah]?.[ayah]])) continue;
    else {
      different.ayat++;
      if (keep === "device") continue;
    }
    put(memorization, surah, ayah, theirs[0]);
    put(memorizationMistakes, surah, ayah, theirs[1]);
  }

  return { work: { bookmarks, playlists, memorization, memorizationMistakes }, added, different };
};
