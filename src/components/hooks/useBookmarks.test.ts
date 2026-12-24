import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { useBookmarks } from "./useBookmarks";

beforeEach(() => localStorage.clear());

const surahsOf = (hook: ReturnType<typeof setUp>) => hook.current.bookmarks.map((b) => b.surahNumber);
const setUp = () => {
  const { result } = renderHook(() => useBookmarks());
  [1, 2, 3].forEach((surah) => act(() => result.current.toggleBookmark(surah, [1, 5])));
  return result;
};

it("saves a range, newest first, and lets it go on a second tap", () => {
  const hook = setUp();
  expect(surahsOf(hook)).toEqual([3, 2, 1]);
  expect(hook.current.isBookmarked(2, [1, 5])).toBe(true);
  expect(hook.current.isBookmarked(2, [1, 4])).toBe(false);
  act(() => hook.current.toggleBookmark(2, [1, 5]));
  expect(surahsOf(hook)).toEqual([3, 1]);
});

it("moves a bookmark to where another stands", () => {
  const hook = setUp();
  const [first, , last] = hook.current.bookmarks;
  act(() => hook.current.reorderBookmarks(first.id, last.id));
  expect(surahsOf(hook)).toEqual([2, 1, 3]);
  act(() => hook.current.reorderBookmarks("gone", last.id));
  expect(surahsOf(hook)).toEqual([2, 1, 3]);
});

it("removes one bookmark", () => {
  const hook = setUp();
  act(() => hook.current.removeBookmark(hook.current.bookmarks[0].id));
  expect(surahsOf(hook)).toEqual([2, 1]);
});
