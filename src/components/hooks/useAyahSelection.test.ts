import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { surahs } from "../../_main/config";
import { defaultQariKey } from "../controls/qari";
import type { PlaylistItem } from "../playlists/playlists";
import { createPlaylistQueue } from "../playlists/playlistQueue";
import { getTracksToPlay } from "../utils";
import { describeAyahTap, describeSpan, useAyahSelection } from "./useAyahSelection";

const AL_MULK = surahs[66]; // 30 ayat

type Options = {
  ayatRange?: [number, number];
  isPlaying?: boolean;
  isLoading?: boolean;
  resetKey?: string;
  playlist?: PlaylistItem[];
};

/** Renders the hook for Al-Mulk with spies for everything it calls. */
const setup = (initial: Options = {}) => {
  const spies = {
    setAyatRange: vi.fn(),
    loadSelection: vi.fn(),
    handleAyatClick: vi.fn(),
    playItem: vi.fn(),
    showItem: vi.fn(),
    enterSurah: vi.fn(),
  };
  const useSelectionFor = ({ ayatRange = [1, 30], isPlaying = false, isLoading = false, resetKey = "surah:67", playlist }: Options) => {
    const items = playlist ?? [];
    const tracks = playlist
      ? items.flatMap((item) => getTracksToPlay(item.ayatRange, item.surahNumber, defaultQariKey))
      : getTracksToPlay(ayatRange, AL_MULK.number, defaultQariKey);
    return useAyahSelection({
      isPlaying,
      isLoading,
      surah: AL_MULK,
      ayatRange,
      tracksToPlay: tracks,
      setAyatRange: spies.setAyatRange,
      loadSelection: spies.loadSelection,
      handleAyatClick: spies.handleAyatClick,
      onEnterSurah: spies.enterSurah,
      playlist: playlist ? { queue: createPlaylistQueue(items, tracks), playItem: spies.playItem, showItem: spies.showItem } : null,
      resetKey,
    });
  };
  const hook = renderHook((props: Options) => useSelectionFor(props), { initialProps: initial });
  return { ...hook, spies };
};

const trackUrlOf = (ayah: number) => getTracksToPlay([ayah, ayah], AL_MULK.number, defaultQariKey)[0].trackUrl;

beforeEach(() => localStorage.clear());

describe("describeSpan", () => {
  it("names one ayah or a span", () => {
    expect(describeSpan([9, 9])).toEqual({ text: "9", spoken: "ayah 9" });
    expect(describeSpan([9, 30])).toEqual({ text: "9–30", spoken: "ayahs 9 to 30" });
  });
});

describe("describeAyahTap", () => {
  it("says what the next tap does", () => {
    expect(describeAyahTap(4, null, false)).toBe("Select ayah 4");
    expect(describeAyahTap(4, null, true)).toBe("Play ayah 4");
    expect(describeAyahTap(4, 4, true)).toBe("Select ayah 4 alone");
    expect(describeAyahTap(2, 7, false)).toBe("Select ayahs 2 to 7");
  });
});

describe("useAyahSelection in a surah", () => {
  it("shows nothing for the whole surah, and the hint until the first tap", () => {
    const { result } = setup();
    expect(result.current.chip).toBeUndefined();
    expect(result.current.playTarget).toBeUndefined();
    expect(result.current.showTip).toBe(true);

    act(() => result.current.tapAyah(3));
    expect(result.current.showTip).toBe(false);
  });

  it("marks a start on the first tap and plays on to the range's end", () => {
    const { result } = setup({ ayatRange: [1, 30] });
    act(() => result.current.tapAyah(9));

    expect(result.current.selectedAyah).toBe(9);
    expect(result.current.hasSelection).toBe(true);
    expect(result.current.chip).toMatchObject({ label: "From 9", next: "Tap where the range ends" });
    expect(result.current.playTarget).toMatchObject({ text: "9–30", spoken: "ayahs 9 to 30" });
  });

  it("plays a start inside the range from its track", () => {
    const { result, spies } = setup({ ayatRange: [5, 12] });
    act(() => result.current.tapAyah(9));
    expect(result.current.playTarget?.text).toBe("9–12");

    act(() => result.current.playTarget?.play?.());
    expect(spies.handleAyatClick).toHaveBeenCalledWith(trackUrlOf(9));
    expect(spies.loadSelection).not.toHaveBeenCalled();
    expect(result.current.selectedAyah).toBeNull();
  });

  it("plays a start outside the range to the surah's end", () => {
    const { result, spies } = setup({ ayatRange: [5, 12] });
    act(() => result.current.tapAyah(20));
    expect(result.current.playTarget?.text).toBe("20–30");

    act(() => result.current.playTarget?.play?.());
    expect(spies.loadSelection).toHaveBeenCalledWith({ surahNumber: 67, ayatRange: [20, 30], autoPlay: true });
  });

  it("sets the range on the second tap, in either order", () => {
    const { result, spies } = setup();
    act(() => result.current.tapAyah(9));
    act(() => result.current.tapAyah(3));

    expect(spies.setAyatRange).toHaveBeenCalledWith([3, 9]);
    expect(result.current.selectedAyah).toBeNull();
  });

  it("selects one ayah alone when it is tapped twice", () => {
    const { result, spies } = setup();
    act(() => result.current.tapAyah(7));
    act(() => result.current.tapAyah(7));

    expect(spies.setAyatRange).toHaveBeenCalledWith([7, 7]);
  });

  it("names a range on the chip and on Play, and clearing it restores the whole surah", () => {
    const { result, spies } = setup({ ayatRange: [3, 5] });
    expect(result.current.chip?.label).toBe("Ayahs 3–5");
    expect(result.current.playTarget).toEqual({ text: "3–5", spoken: "ayahs 3 to 5" });
    // No play action: Play plays the range as it stands.
    expect(result.current.playTarget?.play).toBeUndefined();

    act(() => result.current.chip?.onClear());
    expect(spies.setAyatRange).toHaveBeenCalledWith([1, 30]);
  });

  it("has no range to clear while it plays or loads", () => {
    expect(setup({ ayatRange: [3, 5], isPlaying: true }).result.current.chip).toBeUndefined();
    expect(setup({ ayatRange: [3, 5], isLoading: true }).result.current.chip).toBeUndefined();
  });

  it("calls a one-ayah range an ayah", () => {
    const { result } = setup({ ayatRange: [4, 4] });
    expect(result.current.chip?.label).toBe("Ayah 4");
  });

  it("clears a start from the chip", () => {
    const { result } = setup();
    act(() => result.current.tapAyah(9));
    act(() => result.current.chip?.onClear());
    expect(result.current.selectedAyah).toBeNull();
  });

  it("drops the selection when the list changes", () => {
    const { result, rerender } = setup();
    act(() => result.current.tapAyah(9));
    rerender({ resetKey: "surah:68" });
    expect(result.current.selectedAyah).toBeNull();
  });

  describe("while audio plays", () => {
    it("jumps to an ayah inside the range", () => {
      const { result, spies } = setup({ ayatRange: [1, 10], isPlaying: true });
      act(() => result.current.tapAyah(4));

      expect(spies.handleAyatClick).toHaveBeenCalledWith(trackUrlOf(4));
      expect(result.current.selectedAyah).toBeNull();
    });

    it("selects an ayah outside the range instead of asking, and the new range plays on", () => {
      const { result, spies } = setup({ ayatRange: [1, 5], isPlaying: true });
      act(() => result.current.tapAyah(9));
      expect(result.current.selectedAyah).toBe(9);
      expect(spies.handleAyatClick).not.toHaveBeenCalled();

      // With a start marked, a tap inside the old range ends the new one rather than jumping.
      act(() => result.current.tapAyah(3));
      expect(spies.handleAyatClick).not.toHaveBeenCalled();
      expect(spies.loadSelection).toHaveBeenCalledWith({ surahNumber: 67, ayatRange: [3, 9], autoPlay: true });
    });
  });

  it("drops a start once playback begins", () => {
    const { result, rerender } = setup();
    act(() => result.current.tapAyah(9));
    rerender({ isPlaying: true });
    expect(result.current.selectedAyah).toBeNull();
  });
});

describe("useAyahSelection across surahs on mushaf pages", () => {
  const AL_QALAM = 68; // 52 ayat, after Al-Mulk

  it("marks an ayah of the next surah and lets the surah fields go there", () => {
    const { result, spies } = setup();
    act(() => result.current.tapAyah(5, AL_QALAM));

    expect(result.current.selected).toEqual({ surah: AL_QALAM, ayah: 5 });
    expect(result.current.selectedAyah).toBeNull(); // not in the surah the fields name, yet
    expect(spies.enterSurah).toHaveBeenCalledWith(AL_QALAM);
    expect(spies.loadSelection).not.toHaveBeenCalled();
  });

  it("names the surah on the chip while the fields still name another, and plays to its end", () => {
    const { result, spies } = setup({ ayatRange: [1, 10] });
    act(() => result.current.tapAyah(5, AL_QALAM));
    expect(result.current.chip?.label).toBe("From Al-Qalam 5");
    expect(result.current.playTarget).toMatchObject({ text: "5–52", spoken: "Al-Qalam, ayahs 5 to 52" });

    act(() => result.current.playTarget?.play?.());
    expect(spies.loadSelection).toHaveBeenCalledWith({ surahNumber: AL_QALAM, ayatRange: [5, 52], autoPlay: true });
  });

  it("sets a range in that surah on the second tap, and only there", () => {
    const { result, spies } = setup();
    act(() => result.current.tapAyah(9, AL_QALAM));
    act(() => result.current.tapAyah(3, AL_QALAM));
    expect(spies.loadSelection).toHaveBeenCalledWith({ surahNumber: AL_QALAM, ayatRange: [3, 9], autoPlay: false });
    expect(spies.setAyatRange).not.toHaveBeenCalled();
  });

  it("moves the mark to a third surah, since a range stays within one", () => {
    const { result, spies } = setup();
    act(() => result.current.tapAyah(9));
    act(() => result.current.tapAyah(2, AL_QALAM));
    expect(result.current.selected).toEqual({ surah: AL_QALAM, ayah: 2 });
    expect(spies.loadSelection).not.toHaveBeenCalled();
    expect(spies.setAyatRange).not.toHaveBeenCalled();
  });

  it("keeps the playing surah playing: a tap there selects, and the new range plays on", () => {
    const { result, spies } = setup({ isPlaying: true });
    act(() => result.current.tapAyah(4, AL_QALAM));
    expect(spies.handleAyatClick).not.toHaveBeenCalled();
    expect(result.current.chip?.label).toBe("From Al-Qalam 4");

    act(() => result.current.tapAyah(6, AL_QALAM));
    expect(spies.loadSelection).toHaveBeenCalledWith({ surahNumber: AL_QALAM, ayatRange: [4, 6], autoPlay: true });
  });
});

describe("useAyahSelection in a playlist", () => {
  const playlist: PlaylistItem[] = [
    { surahNumber: 1, ayatRange: [1, 7] },
    { surahNumber: 67, ayatRange: [1, 5] },
  ];

  it("marks where Play starts and shows that passage", () => {
    const { result, spies } = setup({ playlist });
    act(() => result.current.tapPlaylistAyah(1, 2));

    expect(spies.showItem).toHaveBeenCalledWith(1);
    expect(result.current.chip?.label).toBe("From Al-Mulk 3");
    expect(result.current.playTarget).toMatchObject({ text: "from 3", spoken: "from ayah 3" });
    // The queue's eighth track: the passage starts at 7, ayah 3 is two further.
    expect(result.current.markedTrackUrl).toBe(trackUrlOf(3));
    expect(result.current.showTip).toBe(false);

    act(() => result.current.playTarget?.play?.());
    expect(spies.playItem).toHaveBeenCalledWith(1, 2);
  });

  it("keeps the mark when the same ayah is tapped again", () => {
    const { result } = setup({ playlist });
    act(() => result.current.tapPlaylistAyah(1, 2));
    act(() => result.current.tapPlaylistAyah(1, 2));
    expect(result.current.hasSelection).toBe(true);
  });

  it("plays the tapped ayah at once while audio plays", () => {
    const { result, spies } = setup({ playlist, isPlaying: true });
    act(() => result.current.tapPlaylistAyah(0, 4));

    expect(spies.playItem).toHaveBeenCalledWith(0, 4);
    expect(result.current.hasSelection).toBe(false);
  });

  it("ignores a passage that does not exist", () => {
    const { result, spies } = setup({ playlist });
    act(() => result.current.tapPlaylistAyah(5, 0));
    expect(spies.showItem).not.toHaveBeenCalled();
    expect(result.current.hasSelection).toBe(false);
  });
});
