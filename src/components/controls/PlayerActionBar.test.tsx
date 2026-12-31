import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TrackUrl } from "../../_main/types";
import type { SelectionChip } from "../hooks/useAyahSelection";
import type { RepeatCounters } from "../hooks/quranPlayer/useAudioElementEvents";
import type { RepeatSettings } from "../hooks/quranPlayer/repeatSettings";
import PlayerActionBar from "./PlayerActionBar";

const renderBar = (selection: SelectionChip) =>
  render(
    <PlayerActionBar
      isPlaying={false}
      isLoading={false}
      hasStarted={false}
      activeTrackUrl={"" as TrackUrl}
      activeAyatNumber={0}
      playbackRate={1}
      onOpenSpeed={vi.fn()}
      handlePlay={vi.fn()}
      handlePause={vi.fn()}
      onCancelLoading={vi.fn()}
      repeat={{} as RepeatSettings}
      repeatCounters={{} as RepeatCounters}
      onOpenRepeat={vi.fn()}
      playTarget={{ text: "3–5", spoken: "ayahs 3 to 5" }}
      selection={selection}
    />
  );

describe("PlayerActionBar selection", () => {
  it("names a chosen range and offers to clear it", () => {
    const onClear = vi.fn();
    renderBar({ label: "Ayahs 3–5", clearLabel: "Clear the range: the whole surah", onClear });
    expect(screen.getByText("Ayahs 3–5")).toBeTruthy();
    const clear = screen.getByRole("button", { name: "Clear the range: the whole surah" });
    expect(clear.textContent).toBe("Clear"); // a word to read, not only an ×
    fireEvent.click(clear);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("keeps the chip line for a marked start, which says what to tap next", () => {
    renderBar({ label: "From 3", next: "Tap where the range ends", clearLabel: "Clear the start at ayah 3", onClear: vi.fn() });
    expect(screen.getByText("From 3")).toBeTruthy();
    expect(screen.getByText("Tap where the range ends")).toBeTruthy();
  });
});
