import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrackObject } from "../../_main/types";
import { FakeRecitation } from "../../test/fakeRecitation";
import type { Playlist } from "../playlists/playlists";
import { getActiveAyatNumber } from "../utils";
import { buildConcatenatedAudio } from "./quranPlayer/buildConcatenatedAudio";
import useWebQuranPlayer from "./useWebQuranPlayer";

const AYAH_SECONDS = 4;

vi.mock("./quranPlayer/buildConcatenatedAudio", () => ({ buildConcatenatedAudio: vi.fn() }));

const build = vi.mocked(buildConcatenatedAudio);
let audio: FakeRecitation;

/** A piece of audio in which every ayah lasts four seconds. */
const pieceOf = (tracks: TrackObject[]) => {
  audio.duration = tracks.length * AYAH_SECONDS;
  return {
    blobUrl: `blob:${tracks[0].ayatNumber}`,
    offsets: tracks.map(({ trackUrl }, i) => ({ trackUrl, startTime: i * AYAH_SECONDS, endTime: (i + 1) * AYAH_SECONDS })),
    duration: tracks.length * AYAH_SECONDS,
  };
};

const open = () =>
  renderHook(() => {
    const player = useWebQuranPlayer();
    // The app hands the hook its <audio>; these tests hand it a stand-in.
    player.audioPlayerRef.current ??= audio as unknown as HTMLAudioElement;
    return player;
  }).result;

type Player = ReturnType<typeof open>;
const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const listen = (seconds: number) => act(async () => void (await vi.advanceTimersByTimeAsync(seconds * 1000)));
const play = async (player: Player) => {
  act(() => player.current.handlePlay({ activeTrackUrl: player.current.activeTrackUrl }));
  await settle();
};
const ayah = (player: Player) => getActiveAyatNumber(player.current.activeTrackUrl);
const piecesBuilt = () => build.mock.calls.map(([{ tracks }]) => [tracks[0].ayatNumber, tracks.length]);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  audio = new FakeRecitation();
  build.mockImplementation(async ({ tracks }) => pieceOf(tracks));
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});

afterEach(() => vi.useRealTimers());

describe("the web player", () => {
  it("downloads nothing until Play", async () => {
    const player = open();
    await settle();
    expect(build).not.toHaveBeenCalled();
    await play(player);
    expect(player.current.isPlaying).toBe(true);
    expect(piecesBuilt()).toEqual([[1, 7]]);
  });

  it("goes on from where it was paused", async () => {
    const player = open();
    await play(player);
    await listen(6);
    act(() => player.current.handlePause());
    expect(player.current.isPlaying).toBe(false);
    await play(player);
    expect(audio.currentTime).toBeCloseTo(6);
    expect(ayah(player)).toBe(2);
  });

  it("plays the whole range again when Play is pressed after its end", async () => {
    localStorage.setItem("ayatRange", "[1,3]");
    const player = open();
    await play(player);
    await listen(13);
    expect(player.current.isPlaying).toBe(false);
    await play(player);
    expect(ayah(player)).toBe(1);
    expect(audio.currentTime).toBeLessThan(1);
    expect(player.current.isPlaying).toBe(true);
  });

  it("plays a long range in pieces, each built ahead, and stops at its end", async () => {
    localStorage.setItem("surahNumber", "2");
    localStorage.setItem("ayatRange", "[1,45]");
    // The fake has one length for all pieces, so it is set as each is loaded.
    build.mockImplementation(async ({ tracks }) => ({ ...pieceOf(tracks), length: tracks.length }));
    const player = open();
    await play(player);
    audio.duration = 20 * AYAH_SECONDS;
    audio.currentTime = 19 * AYAH_SECONDS;
    expect(piecesBuilt()).toEqual([[1, 20], [21, 20]]);
    await listen(5);
    expect(ayah(player)).toBe(21);
    expect(player.current.isPlaying).toBe(true);
    expect(piecesBuilt()).toEqual([[1, 20], [21, 20], [41, 5]]);
  });

  it("loads the piece that holds an ayah tapped further on", async () => {
    localStorage.setItem("surahNumber", "2");
    localStorage.setItem("ayatRange", "[1,100]");
    const player = open();
    await play(player);
    act(() => player.current.handleAyatClick(player.current.tracksToPlay[59].trackUrl));
    await settle();
    expect(ayah(player)).toBe(60);
    expect(player.current.isPlaying).toBe(true);
  });

  it("says the audio failed to load, and tries again on Retry", async () => {
    build.mockResolvedValueOnce(null);
    const player = open();
    await play(player);
    expect(player.current.buildError).toMatch(/Failed to load audio/);
    expect(player.current.isLoading).toBe(false);
    act(() => player.current.retryAudioBuild());
    await settle();
    expect(player.current.buildError).toBeNull();
    expect(player.current.isPlaying).toBe(true);
  });

  it("stays silent when the download is cancelled before it ends", async () => {
    let finish = () => {};
    build.mockImplementationOnce(({ tracks }) => new Promise((resolve) => (finish = () => resolve(pieceOf(tracks)))));
    const player = open();
    await play(player);
    expect(player.current.isLoading).toBe(true);
    act(() => player.current.cancelLoading());
    finish();
    await settle();
    expect(player.current.isLoading).toBe(false);
    expect(audio.play).not.toHaveBeenCalled();
  });

  it("drops the audio when another surah is chosen", async () => {
    const player = open();
    await play(player);
    act(() => player.current.loadSelection({ surahNumber: 112, ayatRange: [1, 4] }));
    await settle();
    expect(player.current.isPlaying).toBe(false);
    expect(player.current.hasStarted).toBe(false);
    expect(player.current.surah.name).toBe("Al-Ikhlas");
    expect(document.title).toContain("Al-Ikhlas - Ayat 1 / 4");
  });

  it("plays a playlist from the passage asked for", async () => {
    const playlist: Playlist = {
      id: "p",
      name: "Night",
      items: [{ surahNumber: 112, ayatRange: [1, 4] }, { surahNumber: 113, ayatRange: [1, 5] }],
      days: [],
      createdAt: 0,
    };
    const player = open();
    act(() => player.current.playPlaylist(playlist, 4));
    await settle();
    expect(player.current.isPlaying).toBe(true);
    expect(player.current.activeTrackUrl).toBe(player.current.tracksToPlay[4].trackUrl);
    expect(document.title).toContain("Al-Falaq");
  });

  it("seeks while paused without starting playback", async () => {
    const player = open();
    await play(player);
    act(() => player.current.handlePause());
    act(() => player.current.seekTo(3, 0.5));
    expect(audio.currentTime).toBeCloseTo(3.5 * AYAH_SECONDS);
    expect(player.current.isPlaying).toBe(false);
  });

  it("keeps the speed between 1× and 3×", () => {
    const player = open();
    act(() => player.current.changePlaybackRate(9));
    expect(player.current.playbackRate).toBe(3);
    expect(player.current.canIncreasePlaybackRate).toBe(false);
    act(() => player.current.changePlaybackRate(0.2));
    expect(player.current.playbackRate).toBe(1);
  });
});
