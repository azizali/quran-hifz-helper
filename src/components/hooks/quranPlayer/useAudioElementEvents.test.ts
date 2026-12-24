import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrackUrl } from "../../../_main/types";
import { FakeRecitation } from "../../../test/fakeRecitation";
import { freshRepeatProgress, useAudioElementEvents } from "./useAudioElementEvents";

const AYAT_SECONDS = 4;
const url = (ayat: number) => `https://audio/${ayat}` as TrackUrl;

describe("repeating each ayah while the phone is locked", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A locked phone draws no frames.
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal("cancelAnimationFrame", () => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function startPlaying({ ayat = 3, each = 1, whole = 1, playbackRate = 1 }) {
    const audio = new FakeRecitation(ayat * AYAT_SECONDS);
    audio.playbackRate = playbackRate;
    const offsets = Array.from({ length: ayat }, (_, index) => ({
      trackUrl: url(index + 1),
      startTime: index * AYAT_SECONDS,
      endTime: (index + 1) * AYAT_SECONDS,
    }));
    const params = {
      audioPlayerRef: { current: audio as unknown as HTMLAudioElement },
      intentToPlayRef: { current: true },
      repeatRef: { current: { each, whole } },
      repeatProgressRef: { current: freshRepeatProgress() },
      trackOffsetsRef: { current: offsets },
      activeTrackUrlRef: { current: url(1) },
      setActiveTrackUrl: vi.fn(),
      setIsPlaying: vi.fn(),
      onTrackChanged: vi.fn(),
      onPlaybackStopped: vi.fn(),
      onRepeatProgress: vi.fn(),
      playNextChunk: vi.fn(() => false),
      replayRange: vi.fn(() => false),
    };
    renderHook(() => useAudioElementEvents(params));
    void audio.play();

    /** Listens to the end, and returns the ayat heard, e.g. "112233". */
    const listen = () => {
      let heard = "";
      let last = { ayat: 0, time: 0 };
      for (let ms = 0; ms < 600_000 && !params.onPlaybackStopped.mock.calls.length; ms += 10) {
        vi.advanceTimersByTime(10);
        const time = audio.currentTime;
        const ayat = Math.min(Math.floor(time / AYAT_SECONDS) + 1, offsets.length);
        if (ayat !== last.ayat || time < last.time) heard += ayat;
        last = { ayat, time };
      }
      return heard;
    };
    return { audio, params, listen };
  }

  it("plays every ayah, the last one included, as many times as asked", () => {
    expect(startPlaying({ each: 3 }).listen()).toBe("111222333");
  });

  it("plays each ayah once when no repeat is asked for", () => {
    expect(startPlaying({ each: 1 }).listen()).toBe("123");
  });

  it("repeats each ayah again on the next pass of the range", () => {
    expect(startPlaying({ ayat: 2, each: 2, whole: 2 }).listen()).toBe("11221122");
  });

  it("cuts at the end of the ayah at a faster speed too", () => {
    expect(startPlaying({ each: 2, playbackRate: 3 }).listen()).toBe("112233");
  });

  it("goes back when the phone wakes the page late, after the next ayah began", () => {
    const { audio, params } = startPlaying({ each: 2 });
    vi.advanceTimersByTime(1000);
    audio.currentTime = AYAT_SECONDS + 0.3;
    audio.dispatchEvent(new Event("timeupdate"));
    expect(audio.currentTime).toBe(0);
    expect(params.repeatProgressRef.current.ayatPlay).toBe(2);
    expect(params.setActiveTrackUrl).not.toHaveBeenCalled();
  });

  it("repeats the last ayah of a piece before moving on to the next piece", () => {
    const { audio, params } = startPlaying({ each: 2 });
    params.playNextChunk.mockReturnValue(true);
    audio.currentTime = 2 * AYAT_SECONDS;
    vi.advanceTimersByTime(AYAT_SECONDS * 1000 + 500);
    expect(params.playNextChunk).not.toHaveBeenCalled();
    vi.advanceTimersByTime(AYAT_SECONDS * 1000);
    expect(params.playNextChunk).toHaveBeenCalledOnce();
  });

  it("stays put when the listener pauses near the end of an ayah", () => {
    const { audio } = startPlaying({ each: 2 });
    vi.advanceTimersByTime(AYAT_SECONDS * 1000 - 100);
    audio.pause();
    vi.advanceTimersByTime(5000);
    expect(audio.currentTime).toBeCloseTo(AYAT_SECONDS - 0.1);
  });
});
