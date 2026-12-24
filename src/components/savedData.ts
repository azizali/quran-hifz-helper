import * as z from "zod/mini";
import { surahs } from "../_main/config";
import type { Bookmark, SelectionRange } from "./controls/libraryTypes";
import qaris, { type QariKey } from "./controls/qari";
import type { AyahStore, MemorizationStatus } from "./hooks/useMemorization";
import type { AyahMistakes, Mistake } from "./memorize/mistakes";
import type { Playlist, PlaylistItem } from "./playlists/playlists";

/**
 * The shape of everything saved on the device. It may have been written by an
 * older version, or damaged, and one bad value would otherwise stop the app
 * from opening. A bad entry of a list or of the marks is left out, so the rest
 * of the reader's work is kept.
 */

const listOf = <T>(item: z.ZodMiniType<T>) =>
  z.pipe(
    z.array(z.unknown()),
    z.transform((rows): T[] =>
      rows.flatMap((row) => {
        const parsed = item.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      })
    )
  );

const recordOf = <T>(value: z.ZodMiniType<T>) =>
  z.pipe(
    z.record(z.string(), z.unknown()),
    z.transform((entries): Record<string, T> => {
      const kept: Record<string, T> = {};
      for (const [key, entry] of Object.entries(entries)) {
        const parsed = value.safeParse(entry);
        if (parsed.success) kept[key] = parsed.data;
      }
      return kept;
    })
  );

/** Values by surah and ayah. An ayah the Quran does not have is left out. */
const ayahStoreOf = <T>(value: z.ZodMiniType<T>): z.ZodMiniType<AyahStore<T>> =>
  z.pipe(
    recordOf(recordOf(value)),
    z.transform((store): AyahStore<T> =>
      Object.fromEntries(
        surahs.flatMap(({ number, numberOfAyats }) => {
          const ayat = Object.entries(store[number] ?? {}).filter(([ayah]) => {
            const n = Number(ayah);
            return Number.isInteger(n) && n >= 1 && n <= numberOfAyats;
          });
          return ayat.length > 0 ? [[number, Object.fromEntries(ayat)]] : [];
        })
      )
    )
  );

export const surahNumberSchema = z.int().check(z.minimum(1), z.maximum(surahs.length));

export const ayatRangeSchema = z
  .tuple([z.int().check(z.minimum(1)), z.int()])
  .check(z.refine(([from, to]) => from <= to)) as z.ZodMiniType<SelectionRange>;

const fitsItsSurah = ({ surahNumber, ayatRange }: PlaylistItem) =>
  ayatRange[1] <= (surahs[surahNumber - 1]?.numberOfAyats ?? 0); // also asked of a surah that does not exist

const passage = { surahNumber: surahNumberSchema, ayatRange: ayatRangeSchema };
const passageSchema: z.ZodMiniType<PlaylistItem> = z.object(passage).check(z.refine(fitsItsSurah));

export const bookmarksSchema: z.ZodMiniType<Bookmark[]> = listOf(
  z.looseObject({ ...passage, id: z.string(), label: z.string(), createdAt: z.number() }).check(z.refine(fitsItsSurah))
);

const playlistSchema: z.ZodMiniType<Playlist> = z.looseObject({
  id: z.string(),
  name: z.string(),
  description: z.optional(z.string()),
  items: listOf(passageSchema),
  days: listOf(z.int().check(z.minimum(0), z.maximum(6))),
  createdAt: z.number(),
  recommended: z.optional(z.boolean()),
});
export const playlistsSchema = listOf(playlistSchema);
export const activePlaylistSchema: z.ZodMiniType<Playlist | null> = z.nullable(
  // With no passage left it has nothing to play.
  playlistSchema.check(z.refine(({ items }) => items.length > 0))
);

export const qariKeySchema = z.string().check(z.refine((key) => Object.hasOwn(qaris, key))) as unknown as z.ZodMiniType<QariKey>;

const statusSchema: z.ZodMiniType<MemorizationStatus> = z.enum(["memorized", "revise"]);
export const memorizationSchema: z.ZodMiniType<AyahStore<MemorizationStatus>> = ayahStoreOf(statusSchema);

const mistakeSchema: z.ZodMiniType<Mistake> = z.union([
  z.literal("word"),
  z.object({ text: z.string(), letters: z.array(z.int()), harakat: z.array(z.int()) }),
]);
export const mistakesSchema: z.ZodMiniType<AyahStore<AyahMistakes>> = ayahStoreOf(recordOf(mistakeSchema));

/** A number within limits, e.g. a zoom. */
export const between = (min: number, max: number) => z.number().check(z.minimum(min), z.maximum(max));
export const flagSchema = z.boolean();
export const oneOf = <const T extends readonly string[]>(values: T) => z.enum(values) as unknown as z.ZodMiniType<T[number]>;

/** What the reader made, as opposed to how the app looks and where it stands. */
export const READERS_WORK_KEYS = ["bookmarks", "playlists", "memorization", "memorizationMistakes"] as const;

/** When the reader last saved a backup, in milliseconds. */
export const backupTimeSchema: z.ZodMiniType<number | null> = z.nullable(z.int());
export const countSchema = z.int().check(z.minimum(0));

export const translationIdSchema: z.ZodMiniType<number | null> = z.nullable(z.int());

/** Forgets the app's settings and where the reader was, and keeps what the reader made. */
export const resetSettings = () => {
  const kept: readonly string[] = READERS_WORK_KEYS;
  const saved = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  for (const key of saved) if (key !== null && !kept.includes(key)) localStorage.removeItem(key);
};
