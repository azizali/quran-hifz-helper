import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TrackObject, TrackUrl } from "../../_main/types";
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
});
