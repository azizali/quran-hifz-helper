import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SetQueueOptions } from "../../native-audio";
import { getActiveAyatNumber } from "../utils";
import { borrowAudio } from "./audioBorrower";
import useNativeQuranPlayer from "./useNativeQuranPlayer";

/** Stands in for the Swift and Kotlin plugin: it keeps the queue and reports what they report. */
const device = vi.hoisted(() => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const state = { ids: [] as string[], playing: false, index: 0 };
  const emit = (name: string, event: unknown = {}) => listeners.get(name)?.forEach((listener) => listener(event));
  const setPlaying = (playing: boolean) => {
    if (state.playing === playing) return;
    state.playing = playing;
    emit("playbackState", { isPlaying: playing });
  };
  const goTo = (index: number) => {
    state.index = index;
    emit("trackChanged", { index, trackId: state.ids[index] });
  };
  return {
    listeners,
    state,
    emit,
    setPlaying,
    goTo,
    plugin: {
      // As both platforms do, a new queue stops what was playing.
      setQueue: vi.fn(),
      play: vi.fn(),
      pause: vi.fn(),
      seek: vi.fn(),
      setRepeat: vi.fn(),
      setPlaybackRate: vi.fn(),
      addListener: vi.fn(),
    },
  };
});
const downloads = vi.hoisted(() => ({ change: (() => {}) as (change: "added" | "removed") => void }));

vi.mock("../../native-audio", () => ({ NativeQuranAudio: device.plugin }));
vi.mock("../../native-audio/downloadManager", () => ({
  getLocalPaths: async () => new Map(),
  subscribeToDownloadChanges: (listener: typeof downloads.change) => {
    downloads.change = listener;
    return () => {};
  },
}));

const { plugin, state } = device;
const settle = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));
const open = () => renderHook(() => useNativeQuranPlayer()).result;
type Player = ReturnType<typeof open>;
const pressPlay = async (player: Player) => {
  act(() => player.current.handlePlay({ activeTrackUrl: player.current.activeTrackUrl }));
  await settle();
};
const ayah = (player: Player) => getActiveAyatNumber(player.current.activeTrackUrl);
const endOfQueue = () => {
  device.emit("queueEnded");
  device.setPlaying(false);
};

beforeEach(() => {
  localStorage.clear();
  device.listeners.clear();
  Object.assign(state, { ids: [], playing: false, index: 0 });
  plugin.setQueue.mockReset().mockImplementation(async ({ tracks, startIndex = 0 }: SetQueueOptions) => {
    device.setPlaying(false);
    state.ids = tracks.map(({ id }) => id);
    state.index = startIndex;
  });
  plugin.play.mockReset().mockImplementation(async () => device.setPlaying(true));
  plugin.pause.mockReset().mockImplementation(async () => device.setPlaying(false));
  plugin.seek.mockReset().mockImplementation(async ({ index }: { index: number }) => {
    if (index !== state.index) device.goTo(index);
  });
  plugin.setRepeat.mockReset().mockResolvedValue(undefined);
  plugin.setPlaybackRate.mockReset().mockResolvedValue(undefined);
  plugin.addListener.mockReset().mockImplementation(async (name: string, listener: (event: unknown) => void) => {
    const set = device.listeners.get(name) ?? new Set();
    device.listeners.set(name, set.add(listener));
    return { remove: async () => void set.delete(listener) };
  });
});

describe("the native player", () => {
  it("sets no queue until Play", async () => {
    const player = open();
    await settle();
    expect(plugin.setQueue).not.toHaveBeenCalled();
    await pressPlay(player);
    expect(state.ids).toHaveLength(7);
    expect(player.current.isPlaying).toBe(true);
    expect(player.current.hasStarted).toBe(true);
  });

  it("goes on from where it was paused, rather than from the start of the ayah", async () => {
    const player = open();
    await pressPlay(player);
    act(() => device.goTo(2));
    act(() => player.current.handlePause());
    await settle();
    await pressPlay(player);
    expect(plugin.seek).not.toHaveBeenCalled();
    expect(player.current.isPlaying).toBe(true);
    expect(ayah(player)).toBe(3);
  });

  it("plays the whole range again when Play is pressed after its end", async () => {
    localStorage.setItem("ayatRange", "[1,3]");
    const player = open();
    await pressPlay(player);
    act(() => device.goTo(2));
    act(() => endOfQueue());
    await pressPlay(player);
    expect(ayah(player)).toBe(1);
    expect(player.current.isPlaying).toBe(true);
  });

  it("keeps playing, on the same ayah, when the repeat count changes", async () => {
    const player = open();
    await pressPlay(player);
    act(() => device.goTo(3));
    act(() => player.current.setEach(2));
    await settle();
    expect(state.ids).toHaveLength(14);
    expect(state.index).toBe(6);
    expect(ayah(player)).toBe(4);
    expect(player.current.isPlaying).toBe(true);
  });

  it("stays paused when the repeat count changes while paused", async () => {
    const player = open();
    await pressPlay(player);
    act(() => player.current.handlePause());
    act(() => player.current.setWhole(2));
    await settle();
    expect(player.current.isPlaying).toBe(false);
  });

  it("keeps playing when a downloaded ayah is removed from the device", async () => {
    const player = open();
    await pressPlay(player);
    await act(async () => downloads.change("removed"));
    await settle();
    expect(plugin.setQueue).toHaveBeenCalledTimes(2);
    expect(player.current.isPlaying).toBe(true);
  });

  it("counts the plays of an ayah and the passes of the range", async () => {
    localStorage.setItem("ayatRange", "[1,2]");
    localStorage.setItem("repeatEach", "2");
    localStorage.setItem("repeatWhole", "2");
    const player = open();
    await pressPlay(player);
    act(() => device.goTo(5));
    expect(player.current.repeatCounters).toEqual({ ayatPlay: 2, rangePass: 2 });
    expect(ayah(player)).toBe(1);
  });

  it("says nothing of a queue that failed after it was cancelled", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = () => {};
    plugin.setQueue.mockImplementationOnce(() => new Promise((_, reject) => (fail = () => reject(new Error("gone")))));
    const player = open();
    await pressPlay(player);
    act(() => player.current.cancelLoading());
    fail();
    await settle();
    expect(player.current.buildError).toBeNull();
  });

  it("says when the queue could not be set, and tries again on Retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    plugin.setQueue.mockRejectedValueOnce(new Error("no service"));
    const player = open();
    await pressPlay(player);
    expect(player.current.buildError).toMatch(/Failed to load audio/);
    act(() => player.current.retryAudioBuild());
    await settle();
    expect(player.current.buildError).toBeNull();
    expect(player.current.isPlaying).toBe(true);
  });

  it("pauses and lets the queue go when another surah is chosen", async () => {
    const player = open();
    await pressPlay(player);
    act(() => player.current.loadSelection({ surahNumber: 112, ayatRange: [1, 4] }));
    await settle();
    expect(player.current.isPlaying).toBe(false);
    expect(player.current.hasStarted).toBe(false);
    await pressPlay(player);
    expect(state.ids).toHaveLength(4);
  });

  it("gives the sound up to repeated words, then goes on from its ayah with its own queue", async () => {
    const player = open();
    await pressPlay(player);
    const queues = plugin.setQueue.mock.calls.length;
    const at = ayah(player);
    let giveBack = () => {};
    act(() => void (giveBack = borrowAudio({ play: () => {}, pause: () => {} })));
    expect(player.current.isPlaying).toBe(false);
    act(() => {
      device.emit("trackChanged", { index: 0, trackId: "words:a.wav" });
      device.emit("playbackState", { isPlaying: true });
    });
    expect(player.current.isPlaying).toBe(false);
    expect(ayah(player)).toBe(at);
    act(() => giveBack());
    await pressPlay(player);
    expect(plugin.setQueue.mock.calls.length).toBe(queues + 1);
    expect(ayah(player)).toBe(at);
  });
});
