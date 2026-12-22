import { render, screen } from "@testing-library/react";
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
  it("shows no chip for a range, since Play already names it", () => {
    renderBar({ label: "Ayahs 3–5", clearLabel: "Clear the range: the whole surah", onClear: vi.fn(), sameAsPlay: true });
    expect(screen.queryByText("Ayahs 3–5")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear the range: the whole surah" })).toBeNull();
    expect(screen.getByRole("button", { name: "Play ayahs 3 to 5" })).toBeTruthy();
  });

  it("keeps the chip line for a marked start, which says what to tap next", () => {
    renderBar({ label: "From 3", next: "Tap where the range ends", clearLabel: "Clear the start at ayah 3", onClear: vi.fn() });
    expect(screen.getByText("From 3")).toBeTruthy();
    expect(screen.getByText("Tap where the range ends")).toBeTruthy();
  });
});
