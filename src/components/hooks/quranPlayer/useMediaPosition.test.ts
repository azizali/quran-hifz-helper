import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useMediaPosition } from "./useMediaPosition";

const setPositionState = vi.fn();
const handlers = new Map<string, ((details: { seekTime?: number }) => void) | null>();

beforeEach(() => {
  setPositionState.mockClear();
  const mediaSession = { setPositionState, setActionHandler: (name: string, handler: never) => handlers.set(name, handler) };
  Object.defineProperty(navigator, "mediaSession", { value: mediaSession, configurable: true });
});
afterEach(() => {
  cleanup(); // while mediaSession is still there
  Reflect.deleteProperty(navigator, "mediaSession");
});

const setUp = () => {
  const audio = document.createElement("audio");
  const position = { index: 0, positionSeconds: 1, durationSeconds: 10 };
  const seekTo = vi.fn();
  const getPosition = () => position;
  renderHook(() => useMediaPosition({ audioPlayerRef: { current: audio }, getPosition, seekTo }));
  return { audio, position, seekTo };
};

it("tells the lock screen of each new ayah, and not on every tick", () => {
  const { audio, position } = setUp();
  fireEvent(audio, new Event("timeupdate"));
  fireEvent(audio, new Event("timeupdate"));
  expect(setPositionState).toHaveBeenCalledTimes(1);
  expect(setPositionState).toHaveBeenCalledWith({ duration: 10, position: 1, playbackRate: 1 });
  position.index = 1;
  fireEvent(audio, new Event("timeupdate"));
  fireEvent(audio, new Event("seeked"));
  expect(setPositionState).toHaveBeenCalledTimes(3);
});

it("moves within the ayah from the lock screen, never past its end", () => {
  const { seekTo } = setUp();
  handlers.get("seekto")?.({ seekTime: 5 });
  expect(seekTo).toHaveBeenLastCalledWith(0, 0.5);
  handlers.get("seekto")?.({ seekTime: 50 });
  expect(seekTo).toHaveBeenLastCalledWith(0, 1);
});

it("tells nothing of an ayah whose length is not known yet", () => {
  const { audio, position } = setUp();
  position.durationSeconds = 0;
  fireEvent(audio, new Event("play"));
  expect(setPositionState).not.toHaveBeenCalled();
});
