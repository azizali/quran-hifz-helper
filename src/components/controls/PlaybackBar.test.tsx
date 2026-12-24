import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlaybackPosition } from "../hooks/quranPlayer/position";
import PlaybackBar from "./PlaybackBar";

const tracks: TrackObject[] = [1, 2, 3].map((ayatNumber) => ({
  surahNumber: 1,
  ayatNumber,
  trackUrl: `001/00${ayatNumber}` as TrackUrl,
}));

describe("PlaybackBar", () => {
  it("names the reciter beside the ayah, since the reciter button is only an icon", () => {
    render(
      <PlaybackBar
        tracks={tracks}
        activeTrackUrl={tracks[1].trackUrl}
        subscribeToPosition={() => () => {}}
        seekTo={vi.fn()}
        namesSurah={false}
        reciterName="Suwayd"
      />
    );
    expect(screen.getByText("Ayah 2").parentElement?.textContent).toBe("Ayah 2 · Suwayd");
  });

  const setUp = () => {
    const seekTo = vi.fn();
    let hear: (position: PlaybackPosition) => void = () => {};
    const subscribeToPosition = (listener: typeof hear) => {
      hear = listener;
      return () => {};
    };
    render(
      <PlaybackBar tracks={tracks} activeTrackUrl={tracks[0].trackUrl} subscribeToPosition={subscribeToPosition} seekTo={seekTo} namesSurah />
    );
    return { seekTo, hear: (position: PlaybackPosition) => act(() => hear(position)), slider: screen.getByRole("slider") };
  };

  it("shows the time within the ayah playing", () => {
    const { hear, slider } = setUp();
    hear({ index: 1, positionSeconds: 5, durationSeconds: 65 });
    expect(slider.getAttribute("aria-valuetext")).toBe("Al-Fatihah 2, 2 of 3");
    expect(screen.getByText("Al-Fatihah 2").parentElement?.textContent).toBe("Al-Fatihah 2 · 0:05 / 1:05");
  });

  it("moves an ayah at a time with its buttons and the arrow keys, within the selection", () => {
    const { seekTo, slider } = setUp();
    expect(screen.getByRole("button", { name: "Previous ayah" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next ayah" }));
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(seekTo.mock.calls).toEqual([[1, 0], [2, 0]]);
  });

  it("names the ayah under the finger, and moves only once it lets go", () => {
    const { seekTo, slider } = setUp();
    fireEvent.input(slider, { target: { value: "2.5" } });
    expect(slider.getAttribute("aria-valuetext")).toBe("Al-Fatihah 3, 3 of 3");
    expect(seekTo).not.toHaveBeenCalled();
    act(() => void slider.dispatchEvent(new Event("change", { bubbles: true })));
    expect(seekTo).toHaveBeenCalledWith(2, 0.5);
  });
});
