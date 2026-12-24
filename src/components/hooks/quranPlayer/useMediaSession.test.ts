import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { TrackUrl } from "../../../_main/types";
import { getTracksToPlay } from "../../utils";
import { defaultQariKey } from "../../controls/qari";
import { useMediaSession } from "./useMediaSession";

afterEach(() => {
  cleanup(); // while the session it lets go of is still there
  Reflect.deleteProperty(navigator, "mediaSession");
});

const setUp = () => {
  const handlers = new Map<string, (() => void) | null>();
  const session = {
    metadata: null as MediaMetadata | null,
    setActionHandler: (name: string, handler: (() => void) | null) => handlers.set(name, handler),
  };
  Object.defineProperty(navigator, "mediaSession", { configurable: true, value: session });
  const paused: string[] = [];
  const audio = (name: string) => {
    const element = document.createElement("audio");
    vi.spyOn(element, "pause").mockImplementation(() => void paused.push(name));
    return { current: element };
  };
  const tracks = getTracksToPlay([1, 3], 1, defaultQariKey);
  const activeTrackUrlRef = { current: tracks[0].trackUrl as TrackUrl };
  const seekToTrack = vi.fn();
  const { result } = renderHook(() =>
    useMediaSession({
      artistName: "Hifz Helper",
      audioPlayerRef: audio("recitation"),
      keepAliveRef: audio("silence"),
      intentToPlayRef: { current: true },
      activeTrackUrlRef,
      tracksRef: { current: tracks },
      startPlaybackRef: { current: () => {} },
      seekToTrackRef: { current: seekToTrack },
      setIsPlaying: () => {},
    })
  );
  return { handlers, session, paused, tracks, activeTrackUrlRef, seekToTrack, result };
};

// Chrome gives its lock-screen controls to the audio paused last, so resuming needs that to be the recitation.
it("pauses the silent audio before the recitation", () => {
  const { handlers, paused } = setUp();
  handlers.get("pause")?.();
  expect(paused).toEqual(["silence", "recitation"]);
});

it("steps one ayah from the one playing, and no further than the range", () => {
  const { handlers, tracks, activeTrackUrlRef, seekToTrack } = setUp();
  handlers.get("previoustrack")?.();
  expect(seekToTrack).not.toHaveBeenCalled();
  handlers.get("nexttrack")?.();
  expect(seekToTrack).toHaveBeenLastCalledWith(tracks[1].trackUrl);
  activeTrackUrlRef.current = tracks[2].trackUrl;
  handlers.get("nexttrack")?.();
  expect(seekToTrack).toHaveBeenCalledTimes(1);
});

it("names the ayah playing", () => {
  vi.stubGlobal("MediaMetadata", class { constructor(init: MediaMetadataInit) { Object.assign(this, init); } });
  const { session, result, tracks } = setUp();
  result.current.updateMediaSessionMetadata(tracks[1].trackUrl);
  expect(session.metadata).toMatchObject({ title: "Al-Fatihah - Ayat 2 / 7", artist: "Hifz Helper" });
  vi.unstubAllGlobals();
});
