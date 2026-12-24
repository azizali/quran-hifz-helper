import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import LoadingPages from "../mushaf/LoadingPages";
import { useMushafPagesOf, useSurahText } from "./useSurahText";

const online = { now: false };
const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => {
  if (!online.now) throw new Error("offline");
  return new Response(JSON.stringify(["text"]));
});
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => {
  vi.useFakeTimers();
  online.now = false;
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("loads the text as soon as the device is back online", async () => {
  const { result } = renderHook(() => useSurahText(1));
  await settle();
  expect(result.current).toBeNull();
  online.now = true;
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(result.current).toEqual(["text"]);
});

it("tries again by itself, less and less often, and stops with the screen", async () => {
  const { unmount } = renderHook(() => useSurahText(2));
  await settle();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(3_000));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(3_000));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(3_000));
  expect(fetchMock).toHaveBeenCalledTimes(3);
  unmount();
  await vi.advanceTimersByTimeAsync(600_000);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("does not hold back a playlist's pages for a surah that fails", async () => {
  const { result } = renderHook(() => useMushafPagesOf([3, 4], "madani15"));
  expect(result.current).toBeNull();
  await settle();
  expect(result.current).toEqual(new Map());
});

it("says that the pages need a connection once they are slow to come", async () => {
  render(<LoadingPages />);
  expect(screen.getByRole("status").textContent).toBe("Loading the pages…");
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  expect(screen.getByRole("status").textContent).toContain("as soon as you are online");
});
