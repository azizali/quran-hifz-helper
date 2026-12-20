import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { TrackUrl } from "../../../_main/types";
import { useMediaSession } from "./useMediaSession";

afterEach(() => Reflect.deleteProperty(navigator, "mediaSession"));

// Chrome gives its lock-screen controls to the audio paused last, so resuming needs that to be the recitation.
it("pauses the silent audio before the recitation", () => {
  const handlers = new Map<string, (() => void) | null>();
  Object.defineProperty(navigator, "mediaSession", {
    configurable: true,
    value: { setActionHandler: (name: string, handler: (() => void) | null) => handlers.set(name, handler) },
  });
  const paused: string[] = [];
  const audio = (name: string) => {
    const element = document.createElement("audio");
    vi.spyOn(element, "pause").mockImplementation(() => void paused.push(name));
    return { current: element };
  };
  const [audioPlayerRef, keepAliveRef] = [audio("recitation"), audio("silence")];

  renderHook(() =>
    useMediaSession({
      artistName: "Hifz Helper",
      audioPlayerRef,
      keepAliveRef,
      intentToPlayRef: { current: true },
      activeTrackUrlRef: { current: "" as TrackUrl },
      tracksRef: { current: [] },
      startPlaybackRef: { current: () => {} },
      seekToTrackRef: { current: () => {} },
      setIsPlaying: () => {},
    })
  );
  handlers.get("pause")?.();

  expect(paused).toEqual(["silence", "recitation"]);
});
