import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { surahs } from "../../_main/config";
import type { PlaylistItem } from "../playlists/playlists";
import { useMemorizeSession } from "./useMemorizeSession";

const AL_IKHLAS = surahs[111]; // 4 ayat
const setup = (passages: PlaylistItem[] | null = null) =>
  renderHook(
    (props: { listKey: string }) =>
      useMemorizeSession({ active: true, surah: AL_IKHLAS, ayatRange: [1, 4], passages, textKey: "list", ...props }),
    { initialProps: { listKey: "a" } }
  );

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
});

describe("reciting a surah", () => {
  it("shows a hidden ayah on the first tap, and hides all again when another list is opened", () => {
    const { result, rerender } = setup();
    act(() => result.current.onTap({ surah: 112, ayah: 2 }));
    expect(result.current.isShown({ surah: 112, ayah: 2 })).toBe(true);
    expect(result.current.isShown({ surah: 112, ayah: 3 })).toBe(false);
    rerender({ listKey: "b" });
    expect(result.current.isShown({ surah: 112, ayah: 2 })).toBe(false);
  });

  it("shows and hides the surah being read, and leaves its neighbours on the page as they were", () => {
    const { result } = setup();
    act(() => result.current.onTap({ surah: 111, ayah: 5 }));
    expect(result.current.summary?.anyRevealed).toBe(false);

    act(() => result.current.summary?.onToggleRevealAll());
    expect([1, 2, 3, 4].every((ayah) => result.current.isShown({ surah: 112, ayah }))).toBe(true);
    expect(result.current.isShown({ surah: 113, ayah: 1 })).toBe(false);

    act(() => result.current.summary?.onToggleRevealAll());
    expect(result.current.summary?.anyRevealed).toBe(false);
    expect(result.current.isShown({ surah: 111, ayah: 5 })).toBe(true);
  });

  it("marks the ayah the bar is on, then goes on into the next surah", () => {
    const { result } = setup();
    act(() => result.current.onTap({ surah: 112, ayah: 4 }));
    act(() => result.current.markAndAdvance("memorized"));
    expect(result.current.marks.statusOf(112, 4)).toBe("memorized");
    expect(result.current.here).toMatchObject({ surah: 113, ayah: 1 });
    expect(result.current.lookAt).toEqual({ surah: 113, ayah: 1 });
  });
});

describe("reciting a playlist that holds an ayah twice", () => {
  const passages: PlaylistItem[] = [
    { surahNumber: 112, ayatRange: [1, 2] },
    { surahNumber: 112, ayatRange: [2, 3] },
  ];

  it("shows each copy on its own", () => {
    const { result } = setup(passages);
    act(() => result.current.toggleShown({ surah: 112, ayah: 2, passage: 1 }));
    expect(result.current.isShown({ surah: 112, ayah: 2, passage: 1 })).toBe(true);
    expect(result.current.isShown({ surah: 112, ayah: 2, passage: 0 })).toBe(false);
  });

  it("shows and hides every passage at once", () => {
    const { result } = setup(passages);
    act(() => result.current.summary?.onToggleRevealAll());
    expect(result.current.isShown({ surah: 112, ayah: 1, passage: 0 })).toBe(true);
    expect(result.current.isShown({ surah: 112, ayah: 3, passage: 1 })).toBe(true);
  });

  it("goes on from the first copy into the passage that starts with the second", () => {
    const { result } = setup(passages);
    act(() => result.current.onTap({ surah: 112, ayah: 2, passage: 0 }));
    act(() => result.current.markAndAdvance("revise"));
    expect(result.current.here).toEqual({ surah: 112, ayah: 2, passage: 1 });
  });
});
