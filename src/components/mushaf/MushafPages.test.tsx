import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { surahs } from "../../_main/config";
import type { TrackUrl } from "../../_main/types";
import { defaultQariKey } from "../controls/qari";
import { getTracksToPlay } from "../utils";
import MushafPages from "./MushafPages";
import { VIEW_HEIGHT, stubPhoneLayout, yOfAyah } from "../../test/phoneLayout";
import { firstPageOf } from "./mushafFlow";

beforeEach(() => {
  localStorage.clear();
  stubPhoneLayout();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const rest = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)));

type Props = Partial<Parameters<typeof MushafPages>[0]>;

const setup = (props: Props = {}) => {
  const spies = { onRead: vi.fn(), onTapAyah: vi.fn(), onMemorizeTap: vi.fn() };
  const surahNumber = props.surahNumber ?? 77;
  // One request, as the player keeps it until the reader asks for another place.
  const destination = { surah: surahNumber, ayah: props.ayatRange?.[0] ?? 1 };
  const all = (p: Props): Parameters<typeof MushafPages>[0] => {
    const surah = p.surahNumber ?? surahNumber;
    const range: [number, number] = p.ayatRange ?? [1, surahs[surah - 1].numberOfAyats];
    return {
      layout: "madani15",
      surahNumber: surah,
      ayatRange: range,
      destination,
      cleared: 0,
      lookAt: null,
      tracksToPlay: getTracksToPlay(range, surah, defaultQariKey),
      activeTrackUrl: "" as TrackUrl,
      selected: null,
      mode: "read",
      isShown: () => false,
      memorize: undefined,
      zoom: 1,
      onZoomChange: vi.fn(),
      ...spies,
      ...p,
    };
  };
  const view = render(<MushafPages {...all(props)} />);
  const root = () => view.container.querySelector<HTMLElement>(".mushaf")!;
  return {
    ...view,
    spies,
    root,
    update: (p: Props) => view.rerender(<MushafPages {...all({ ...props, ...p })} />),
    drawn: () => Array.from(root().querySelectorAll<HTMLElement>(".mushaf-page"), (p) => Number(p.dataset.page)),
    /** The reader scrolls the pages to `top`, as a finger or a wheel would. */
    scrollByHand: (top: number) => {
      fireEvent.wheel(root());
      root().scrollTop = top;
      fireEvent.scroll(root());
    },
  };
};

const opened = () => screen.findByText(/77\. Al-Mursalat/);

describe("MushafPages, reading on past the surah", () => {
  it("opens the surah at its banner, part-way down a page it shares, and draws only a few pages", async () => {
    const view = setup();
    await opened();
    expect(view.root().scrollTop).toBeCloseTo(yOfAyah(77, 1) - 40);
    expect(view.drawn()).toContain(firstPageOf("madani15", 77));
    expect(view.drawn().length).toBeLessThan(6);
  });

  it("prints the surah before in full ink, and passes on a tap on it with its surah", async () => {
    const view = setup();
    await opened();
    const ayah = view.container.querySelector<HTMLElement>('.mushaf-ayah[data-surah="76"][data-ayah="31"]')!;
    expect(ayah.dataset.state).toBe("in");
    fireEvent.click(ayah.querySelector(".w")!);
    expect(view.spies.onTapAyah).toHaveBeenCalledWith(31, 76);
  });

  it("in Memorize mode, reports a tap on the words of the surah before with its surah and key, and selects nothing", async () => {
    const view = setup({ mode: "memorize", isShown: ({ surah, ayah }) => surah === 76 && ayah === 31, memorize: { statusOf: () => undefined, mistakesOf: () => undefined, marking: null, focus: null } });
    await opened();
    const ayah = view.container.querySelector<HTMLElement>('.mushaf-ayah[data-surah="76"][data-ayah="31"]')!;
    fireEvent.click(ayah.querySelector(".w")!);
    expect(view.spies.onMemorizeTap).toHaveBeenCalledWith(
      expect.objectContaining({ surah: 76, ayah: 31 })
    );
    expect(view.spies.onTapAyah).not.toHaveBeenCalled();
  });

  it("in Memorize mode, a hold on a word is told as a hold, and does not also tap", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const view = setup({ mode: "memorize", isShown: ({ surah, ayah }) => surah === 76 && ayah === 31, memorize: { statusOf: () => undefined, mistakesOf: () => undefined, marking: null, focus: null } });
      await vi.waitFor(() => expect(view.container.querySelector(".mushaf-ayah")).not.toBeNull());
      const word = view.container.querySelector<HTMLElement>('.mushaf-ayah[data-surah="76"][data-ayah="31"] .w[data-word]')!;
      fireEvent.pointerDown(word);
      act(() => void vi.advanceTimersByTime(500));
      fireEvent.pointerUp(word);
      fireEvent.click(word);
      expect(view.spies.onMemorizeTap).toHaveBeenCalledTimes(1);
      expect(view.spies.onMemorizeTap).toHaveBeenCalledWith(expect.objectContaining({ ayah: 31, hold: true }));
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks the ayat of a chosen range, and none when the whole surah is chosen", async () => {
    const ranged = setup({ ayatRange: [1, 10] });
    await opened();
    const marked = (surah: number, ayah: number) =>
      ranged.container.querySelector<HTMLElement>(`.mushaf-ayah[data-surah="${surah}"][data-ayah="${ayah}"]`)?.dataset.ranged;
    expect(marked(77, 2)).toBe("true");
    expect(marked(77, 12)).toBeUndefined();
    expect(marked(76, 31)).toBeUndefined();
    cleanup();
    const whole = setup();
    await opened();
    expect(whole.container.querySelector("[data-ranged]")).toBeNull();
  });

  it("greys only the rest of the surah that holds the range", async () => {
    const view = setup({ ayatRange: [1, 10] });
    await opened();
    const stateOf = (surah: number, ayah: number) =>
      view.container.querySelector<HTMLElement>(`.mushaf-ayah[data-surah="${surah}"][data-ayah="${ayah}"]`)?.dataset.state;
    expect(stateOf(77, 2)).toBe("in");
    expect(stateOf(77, 12)).toBe("out");
    expect(stateOf(76, 31)).toBe("in");
  });

  it("tells when the reader has scrolled on into the next surah, once the scroll rests", async () => {
    const view = setup();
    await opened();
    view.scrollByHand(yOfAyah(78, 1) + 100);
    expect(view.spies.onRead).not.toHaveBeenCalled();
    await rest();
    expect(view.spies.onRead).toHaveBeenCalledWith(78);
    expect(view.drawn()).toContain(firstPageOf("madani15", 78));
  });

  it("keeps the pages still when the surah follows the reader there", async () => {
    const view = setup();
    await opened();
    const top = yOfAyah(78, 1) + 100;
    view.scrollByHand(top);
    await rest();
    view.update({ surahNumber: 78, ayatRange: [1, 40] });
    await rest();
    expect(view.root().scrollTop).toBe(top);
  });

  it("tells the surah being read again when the reader clears what kept the surah, without a scroll", async () => {
    const view = setup({ ayatRange: [5, 12] });
    await opened();
    view.scrollByHand(yOfAyah(78, 1) + 100);
    await rest();
    view.spies.onRead.mockClear();
    view.update({ ayatRange: [1, 50], cleared: 1 });
    expect(view.spies.onRead).toHaveBeenCalledWith(78);
  });

  it("points the way back up or down the pages, to where it is", async () => {
    const view = setup({ ayatRange: [5, 12] });
    await opened();
    view.scrollByHand(yOfAyah(78, 1) + 100);
    await rest();
    expect(screen.getByRole("button", { name: "Back to Al-Mursalat 5" }).dataset.way).toBe("up");
    view.scrollByHand(yOfAyah(76, 1));
    await rest();
    expect(screen.getByRole("button", { name: "Back to Al-Mursalat 5" }).dataset.way).toBe("down");
  });

  it("does not take the pages' own moves for reading", async () => {
    const view = setup();
    await opened();
    view.root().scrollTop = yOfAyah(78, 1) + 100;
    fireEvent.scroll(view.root());
    await rest();
    expect(view.spies.onRead).not.toHaveBeenCalled();
  });

  it("goes where the reader asks, also many pages away", async () => {
    const view = setup();
    await opened();
    view.update({ surahNumber: 2, ayatRange: [255, 257], destination: { surah: 2, ayah: 255 } });
    await screen.findAllByText(/Al-Baqarah/);
    await rest();
    expect(view.root().scrollTop).toBeCloseTo(yOfAyah(2, 255) - 40);
    expect(view.drawn().length).toBeLessThan(6);
  });
});

describe("MushafPages while the recitation plays", () => {
  const tracks = getTracksToPlay([1, 50], 77, defaultQariKey);

  it("follows the recitation until the reader scrolls away, then offers the way back", async () => {
    const view = setup({ activeTrackUrl: tracks[4].trackUrl });
    await opened();
    expect(view.root().dataset.follow).toBe("on");

    view.scrollByHand(yOfAyah(80, 1));
    await rest();
    expect(view.root().dataset.follow).toBe("off");
    // Reading on while it plays changes nothing about what plays.
    expect(view.spies.onRead).toHaveBeenCalledWith(80);
    const back = screen.getByRole("button", { name: "Back to Al-Mursalat 5" });

    // The next ayah does not pull the reader back.
    const top = view.root().scrollTop;
    view.update({ activeTrackUrl: tracks[5].trackUrl });
    await rest();
    expect(view.root().scrollTop).toBe(top);

    fireEvent.click(back);
    expect(view.root().dataset.follow).toBe("on");
    expect(view.root().scrollTop).toBeCloseTo(yOfAyah(77, 6) - VIEW_HEIGHT * 0.25);
    expect(view.spies.onTapAyah).not.toHaveBeenCalled();
  });

  it("follows the next recitation again, even if the reader had scrolled away from the last one", async () => {
    const view = setup({ activeTrackUrl: tracks[4].trackUrl });
    await opened();
    view.scrollByHand(yOfAyah(80, 1));
    await rest();
    view.update({ activeTrackUrl: "" as TrackUrl });
    view.update({ activeTrackUrl: tracks[20].trackUrl });
    await rest();
    expect(view.root().dataset.follow).toBe("on");
    expect(view.root().scrollTop).toBeCloseTo(yOfAyah(77, 21) - VIEW_HEIGHT * 0.25);
  });
});
