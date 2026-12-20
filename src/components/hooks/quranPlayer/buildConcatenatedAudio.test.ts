import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrackObject, TrackUrl } from "../../../_main/types";
import { buildConcatenatedAudio } from "./buildConcatenatedAudio";

const track = (ayatNumber: number) =>
  ({ trackUrl: `https://example.com/00200${ayatNumber}.mp3` as TrackUrl, surahNumber: 2, ayatNumber }) as TrackObject;

/** Decodes any file to one second of silence. */
class FakeDecoder {
  constructor(
    _channels: number,
    _length: number,
    readonly sampleRate: number
  ) {}
  async decodeAudioData() {
    return {
      length: this.sampleRate,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(this.sampleRate),
    };
  }
}

describe("merging ayat into one piece of audio", () => {
  const openedAudioContext = vi.fn();

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => new Response(new ArrayBuffer(200)));
    vi.stubGlobal("OfflineAudioContext", FakeDecoder);
    vi.stubGlobal(
      "AudioContext",
      class extends FakeDecoder {
        constructor() {
          super(1, 1, 48_000);
          openedAudioContext();
        }
        async close() {}
      }
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:piece");
  });

  afterEach(() => {
    openedAudioContext.mockClear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const build = () =>
    buildConcatenatedAudio({ tracks: [track(1), track(2)], onProgress: () => {}, isStale: () => false });

  it("puts the ayat one after another in a single file", async () => {
    const built = await build();
    expect(built?.blobUrl).toBe("blob:piece");
    expect(built?.offsets.map(({ startTime, endTime }) => [startTime, endTime])).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });

  // An open AudioContext makes iOS treat the page as ambient sound, which a locked phone mutes.
  it("never opens an AudioContext, so a locked iPhone keeps its sound", async () => {
    await build();
    expect(openedAudioContext).not.toHaveBeenCalled();
  });
});
