import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useMemorization } from "./useMemorization";

beforeEach(() => localStorage.clear());
const open = () => renderHook(() => useMemorization()).result;

describe("useMemorization", () => {
  it("sets an ayah memorized or to revise, and back to new when the same mark is made again", () => {
    const marks = open();
    const seen = [marks.current.statusOf(2, 8)];
    for (const status of ["memorized", "revise", "revise"] as const) {
      act(() => marks.current.mark(2, 8, status));
      seen.push(marks.current.statusOf(2, 8));
    }
    expect(seen).toEqual([undefined, "memorized", "revise", undefined]);
  });

  it("keeps an ayah's mistakes when it is marked to revise", () => {
    const marks = open();
    act(() => marks.current.setMistake(2, 8, 4, "word"));
    act(() => marks.current.mark(2, 8, "revise"));
    expect(marks.current.mistakesOf(2, 8)).toEqual({ 4: "word" });
    expect(marks.current.undoable).toBeNull();
  });

  it("sets an ayah to revise when a word in it is marked, even a memorized one", () => {
    const marks = open();
    act(() => marks.current.mark(2, 8, "memorized"));
    act(() => marks.current.setMistake(2, 8, 4, "word"));
    expect(marks.current.statusOf(2, 8)).toBe("revise");
    expect(marks.current.mistakesOf(2, 8)).toEqual({ 4: "word" });
    expect(marks.current.countsOf([{ surahNumber: 2, ayatRange: [1, 286] }])).toEqual({
      memorized: 0,
      revise: 1,
      fresh: 285,
      mistakes: 1,
    });
  });

  it("counts every passage of a playlist, and an ayah in two of them once", () => {
    const marks = open();
    act(() => marks.current.mark(112, 1, "memorized"));
    act(() => marks.current.setMistake(113, 2, 1, "word"));
    expect(
      marks.current.countsOf([
        { surahNumber: 112, ayatRange: [1, 4] },
        { surahNumber: 113, ayatRange: [1, 5] },
        { surahNumber: 113, ayatRange: [2, 3] },
      ])
    ).toEqual({ memorized: 1, revise: 1, fresh: 7, mistakes: 1 });
  });

  it("keeps the ayah to revise when its last mistake is removed", () => {
    const marks = open();
    act(() => marks.current.setMistake(2, 8, 4, "word"));
    act(() => marks.current.setMistake(2, 8, 4, null));
    expect(marks.current.mistakesOf(2, 8)).toBeUndefined();
    expect(marks.current.statusOf(2, 8)).toBe("revise");
  });

  it("clears an ayah's mistakes when it is marked memorized, and puts them back on undo", () => {
    const marks = open();
    act(() => marks.current.setMistake(2, 8, 4, "word"));
    act(() => marks.current.setMistake(2, 8, 1, { text: "مَن", letters: [0], harakat: [] }));
    act(() => marks.current.setMistake(2, 9, 0, "word"));
    act(() => marks.current.mark(2, 8, "memorized"));
    expect(marks.current.statusOf(2, 8)).toBe("memorized");
    expect(marks.current.mistakesOf(2, 8)).toBeUndefined();
    expect(marks.current.mistakesOf(2, 9)).toEqual({ 0: "word" });
    expect(marks.current.undoable?.message).toBe("Ayah 8: 2 mistakes cleared");

    act(() => marks.current.undo());
    expect(marks.current.statusOf(2, 8)).toBe("revise");
    expect(marks.current.mistakesOf(2, 8)).toEqual({ 4: "word", 1: { text: "مَن", letters: [0], harakat: [] } });
    expect(marks.current.undoable).toBeNull();
  });

  it("marks a whole surah memorized, and puts every mark and mistake back on undo", () => {
    const marks = open();
    const counts = () => marks.current.countsOf([{ surahNumber: 112, ayatRange: [1, 4] }]);
    act(() => marks.current.mark(112, 1, "memorized"));
    act(() => marks.current.setMistake(112, 2, 1, "word"));
    act(() => marks.current.mark(113, 1, "revise"));
    const before = counts();
    act(() => marks.current.markSurah(112, "memorized"));
    expect(counts()).toEqual({ memorized: 4, revise: 0, fresh: 0, mistakes: 0 });
    expect(marks.current.statusOf(113, 1)).toBe("revise");
    act(() => marks.current.undo());
    expect(counts()).toEqual(before);
    expect(marks.current.mistakesOf(112, 2)).toEqual({ 1: "word" });
  });

  it("keeps a surah's mistakes when all of it is to revise, and clears them with its marks", () => {
    const marks = open();
    const counts = () => marks.current.countsOf([{ surahNumber: 112, ayatRange: [1, 4] }]);
    act(() => marks.current.setMistake(112, 2, 1, "word"));
    act(() => marks.current.markSurah(112, "revise"));
    expect(counts()).toEqual({ memorized: 0, revise: 4, fresh: 0, mistakes: 1 });
    act(() => marks.current.markSurah(112, undefined));
    expect(counts()).toEqual({ memorized: 0, revise: 0, fresh: 4, mistakes: 0 });
    expect(JSON.parse(localStorage.getItem("memorization")!)).toEqual({});
  });

  it("is kept on the device, beside the marks saved before mistakes existed", () => {
    localStorage.setItem("memorization", JSON.stringify({ 2: { 6: "memorized" } }));
    const marks = open();
    act(() => marks.current.setMistake(2, 8, 4, "word"));
    const reopened = open();
    expect(reopened.current.statusOf(2, 6)).toBe("memorized");
    expect(reopened.current.mistakesOf(2, 8)).toEqual({ 4: "word" });
  });
});
