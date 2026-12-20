import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAndroidKeepAlive } from "./useAndroidKeepAlive";

const ANDROID = "Mozilla/5.0 (Linux; Android 17; Pixel 9) Chrome/149.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) Version/27.2 Mobile Safari/604.1";

/** Stands in for the silent <audio>, which jsdom can't play. */
class FakeAudio {
  static made: FakeAudio[] = [];
  loop = false;
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn();
  constructor(readonly src: string) {
    FakeAudio.made.push(this);
  }
}

describe("keeping Android's permission to play while locked", () => {
  const recitation = { current: document.createElement("audio") };
  const render = (active: boolean) =>
    renderHook((props) => useAndroidKeepAlive({ audioPlayerRef: recitation, active: props.active }), {
      initialProps: { active },
    });

  beforeEach(() => {
    FakeAudio.made = [];
    vi.stubGlobal("Audio", FakeAudio);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ANDROID);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:silence");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  });

  afterEach(() => vi.unstubAllGlobals());

  it("loops silence for as long as playback is wanted, across the end of a piece", () => {
    const { rerender } = render(true);
    recitation.current.dispatchEvent(new Event("pause"));
    recitation.current.dispatchEvent(new Event("ended"));
    rerender({ active: true });

    expect(FakeAudio.made).toHaveLength(1);
    const [silence] = FakeAudio.made;
    expect(silence.loop).toBe(true);
    expect(silence.play).toHaveBeenCalled();
    expect(silence.pause).not.toHaveBeenCalled();
  });

  it("lets go when playback stops, so the notification can close", () => {
    const { rerender } = render(true);
    rerender({ active: false });
    const [silence] = FakeAudio.made;
    expect(silence.pause).toHaveBeenCalled();
    expect(silence.removeAttribute).toHaveBeenCalledWith("src");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:silence");
  });

  it("starts again with the recitation after an interruption such as a call", () => {
    render(true);
    const [silence] = FakeAudio.made;
    silence.play.mockClear();
    recitation.current.dispatchEvent(new Event("play"));
    expect(silence.play).toHaveBeenCalledOnce();
  });

  it("stays out of the way on an iPhone and while nothing plays", () => {
    render(false);
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE);
    render(true);
    expect(FakeAudio.made).toHaveLength(0);
  });
});
