import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  backupFileName,
  countWork,
  createBackup,
  describeWork,
  mergeWork,
  readBackup,
  readSavedWork,
  writeSavedWork,
  type ReadersWork,
} from "./backup";

const NOW = new Date(2026, 11, 3, 9);
const none: ReadersWork = { bookmarks: [], playlists: [], memorization: {}, memorizationMistakes: {} };
const bookmark = (id: string, from: number, to: number) => ({
  id,
  label: "Al-Baqarah",
  surahNumber: 2,
  ayatRange: [from, to] as [number, number],
  createdAt: 1,
});
const playlist = (id: string, name = "Morning") => ({
  id,
  name,
  items: [{ surahNumber: 112, ayatRange: [1, 4] as [number, number] }],
  days: [1],
  createdAt: 1,
});
const letters = { text: "كتب", letters: [1], harakat: [0] };
const work: ReadersWork = {
  bookmarks: [bookmark("a", 1, 5)],
  playlists: [playlist("p")],
  memorization: { 2: { 8: "revise", 9: "memorized" } },
  memorizationMistakes: { 2: { 8: { 4: "word", 1: letters } } },
};

const reading = (text: string) => {
  const result = readBackup(text);
  if (!result.ok) throw new Error(result.problem);
  return result.backup;
};
const problemWith = (text: string) => {
  const result = readBackup(text);
  return result.ok ? null : result.problem;
};
const fileWith = (changes: object) => JSON.stringify({ ...JSON.parse(createBackup(work, NOW)), ...changes });

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("the backup file", () => {
  it("gives back all that was put in it", () => {
    expect(reading(createBackup(work, NOW))).toEqual({ savedAt: NOW.getTime(), work, unreadable: 0 });
  });

  it("is named by its day", () => {
    expect(backupFileName(NOW)).toBe("hifz-helper-backup-2026-12-03.txt");
  });

  it("is still read when an editor has put a byte order mark before it", () => {
    expect(reading(`\uFEFF${createBackup(work, NOW)}`).work).toEqual(work);
  });

  it.each([["a photo", "\u0089PNG"], ["nothing", ""], ["other data", '{"a":1}'], ["null", "null"]])(
    "says so when it is %s",
    (_, text) => expect(problemWith(text)).toMatch(/not a Hifz Helper backup/)
  );

  it("says so when it was cut short, or a part of it is missing", () => {
    expect(problemWith(createBackup(work, NOW).slice(0, -20))).toMatch(/damaged/);
    expect(problemWith(fileWith({ work: { ...work, memorization: undefined } }))).toMatch(/damaged/);
  });

  it("asks for an update when a newer version made it", () => {
    expect(problemWith(fileWith({ version: 2 }))).toMatch(/newer version/);
  });

  it("keeps the good entries, and counts those that can't be read", () => {
    const { work: kept, unreadable } = reading(
      fileWith({
        work: {
          bookmarks: [...work.bookmarks, { nonsense: true }],
          playlists: work.playlists,
          memorization: { 2: { 8: "revise", 9: "memorized", 900: "revise" }, 200: { 1: "revise" } },
          memorizationMistakes: { 2: { 8: { 4: "word", 1: letters, 2: 5 } } },
        },
      })
    );
    expect(kept).toEqual(work);
    expect(unreadable).toBe(4);
  });
});

describe("restoring", () => {
  it("puts everything on a new device", () => {
    expect(mergeWork(none, work, "device")).toEqual({
      work,
      added: { ayat: 2, bookmarks: 1, playlists: 1 },
      different: { ayat: 0, playlists: 0 },
    });
  });

  it("changes nothing when it is all there already", () => {
    expect(mergeWork(work, work, "backup")).toEqual({
      work,
      added: { ayat: 0, bookmarks: 0, playlists: 0 },
      different: { ayat: 0, playlists: 0 },
    });
  });

  it("keeps what only the device has, and does not save one range twice", () => {
    const device = { ...none, bookmarks: [bookmark("b", 1, 5), bookmark("c", 7, 8)], memorization: { 1: { 1: "memorized" as const } } };
    const merged = mergeWork(device, work, "backup").work;
    expect(merged.bookmarks.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(merged.memorization).toEqual({ 1: { 1: "memorized" }, ...work.memorization });
  });

  it("lets the reader say which stays where the two differ, status and mistakes together", () => {
    const device: ReadersWork = {
      ...none,
      playlists: [playlist("p", "Evening")],
      memorization: { 2: { 8: "memorized" } },
    };
    const kept = mergeWork(device, work, "device");
    expect(kept.different).toEqual({ ayat: 1, playlists: 1 });
    expect(kept.work.memorization[2]).toEqual({ 8: "memorized", 9: "memorized" });
    expect(kept.work.memorizationMistakes[2]?.[8]).toBeUndefined();
    expect(kept.work.playlists[0].name).toBe("Evening");

    const replaced = mergeWork(device, work, "backup");
    expect(replaced.work.memorization[2]).toEqual({ 8: "revise", 9: "memorized" });
    expect(replaced.work.memorizationMistakes).toEqual(work.memorizationMistakes);
    expect(replaced.work.playlists[0].name).toBe("Morning");
  });

  it("takes the device's mistakes away with its status when the backup's stays", () => {
    const cleared: ReadersWork = { ...none, memorization: { 2: { 8: "memorized" } } };
    expect(mergeWork(work, cleared, "backup").work.memorizationMistakes[2]?.[8]).toBeUndefined();
  });

  it("does not touch the device's own copy while it is only looking", () => {
    const device = structuredClone(work);
    mergeWork(device, { ...none, memorization: { 2: { 8: "memorized", 10: "revise" } } }, "backup");
    expect(device).toEqual(work);
  });
});

describe("the device's copy", () => {
  it("is read back as it was written, and empty when there is none", () => {
    expect(readSavedWork()).toEqual(none);
    writeSavedWork(work);
    expect(readSavedWork()).toEqual(work);
  });

  it("is put back whole when there is no room for the new one", () => {
    writeSavedWork(work);
    const setItem = localStorage.setItem.bind(localStorage);
    let writes = 0;
    const full = (key: string, value: string) => {
      if (++writes === 3) throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    };
    const target = Object.hasOwn(localStorage, "setItem") ? localStorage : Object.getPrototypeOf(localStorage);
    vi.spyOn(target, "setItem").mockImplementation(full as never);
    expect(() => writeSavedWork(none)).toThrow("full");
    expect(readSavedWork()).toEqual(work);
  });
});

it("says how much there is", () => {
  expect(describeWork(countWork(work))).toBe("2 marked ayahs, 1 bookmark and 1 playlist");
  expect(describeWork(countWork(none))).toBe("");
});
