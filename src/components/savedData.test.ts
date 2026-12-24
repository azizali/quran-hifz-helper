import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  activePlaylistSchema,
  ayatRangeSchema,
  between,
  bookmarksSchema,
  memorizationSchema,
  mistakesSchema,
  oneOf,
  playlistsSchema,
  qariKeySchema,
  resetSettings,
  surahNumberSchema,
} from "./savedData";

const bookmark = { id: "a", label: "Al-Fatihah 1–7", surahNumber: 1, ayatRange: [1, 7], createdAt: 1 };
const playlist = { id: "p", name: "Morning", items: [{ surahNumber: 112, ayatRange: [1, 4] }], days: [1], createdAt: 1 };

describe("saved lists", () => {
  it("keeps good bookmarks and leaves out damaged ones", () => {
    const damaged = [null, {}, { ...bookmark, ayatRange: [1, 8] }, { ...bookmark, ayatRange: [7, 1] }];
    expect(bookmarksSchema.parse([bookmark, ...damaged])).toEqual([bookmark]);
  });

  it("leaves out a surah that does not exist rather than failing on it", () => {
    expect(bookmarksSchema.parse([{ ...bookmark, surahNumber: 500 }, { ...bookmark, surahNumber: 0 }, bookmark])).toEqual([bookmark]);
  });

  it("keeps a playlist and leaves out its damaged passages and days", () => {
    const saved = { ...playlist, items: [...playlist.items, { surahNumber: 200, ayatRange: [1, 2] }], days: [1, 9] };
    expect(playlistsSchema.parse([saved, "nonsense"])).toEqual([playlist]);
  });

  it("does not play a playlist with no passage left", () => {
    expect(activePlaylistSchema.safeParse({ ...playlist, items: [] }).success).toBe(false);
    expect(activePlaylistSchema.parse(null)).toBeNull();
  });
});

describe("saved marks", () => {
  it("keeps every good mark beside a damaged one", () => {
    expect(memorizationSchema.parse({ 1: { 1: "memorized", 2: "nonsense" }, 2: 5 })).toEqual({ 1: { 1: "memorized" } });
  });

  it("keeps words, letters and harakat, and leaves out what is none of them", () => {
    const letters = { text: "كتب", letters: [1], harakat: [] };
    expect(mistakesSchema.parse({ 1: { 1: { 0: "word", 1: letters, 2: { letters: 1 } } } })).toEqual({
      1: { 1: { 0: "word", 1: letters } },
    });
  });
});

describe("saved choices", () => {
  it.each([
    ["a surah past the last", surahNumberSchema, 115],
    ["half a surah", surahNumberSchema, 1.5],
    ["a range turned round", ayatRangeSchema, [5, 2]],
    ["a reciter no longer offered", qariKeySchema, "nobody"],
    ["a name every object has", qariKeySchema, "toString"],
    ["a size past its limits", between(0.5, 4), 40],
    ["an option that is gone", oneOf(["a", "b"]), "c"],
  ])("refuses %s", (_, schema, value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });
});

describe("resetSettings", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("forgets the settings and keeps what the reader made", () => {
    const work = ["bookmarks", "playlists", "memorization", "memorizationMistakes"];
    [...work, "surahNumber", "pageLayout", "tour"].forEach((key) => localStorage.setItem(key, "1"));
    resetSettings();
    expect(work.map((key) => localStorage.getItem(key))).toEqual(["1", "1", "1", "1"]);
    expect(localStorage.length).toBe(4);
  });
});
