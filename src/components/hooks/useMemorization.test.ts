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
    expect(marks.current.cleared).toBeNull();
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
    expect(marks.current.cleared).toMatchObject({ ayah: 8, count: 2 });

    act(() => marks.current.undoCleared());
    expect(marks.current.statusOf(2, 8)).toBe("revise");
    expect(marks.current.mistakesOf(2, 8)).toEqual({ 4: "word", 1: { text: "مَن", letters: [0], harakat: [] } });
    expect(marks.current.cleared).toBeNull();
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
