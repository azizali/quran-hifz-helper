import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { DownloadOptions } from "../../native-audio/fetchAudio";
import { defaultQariKey as qari } from "../controls/qari";
import { useOfflineAyahs } from "./useOfflineAyahs";

/** The browser's saved ayat by surah, and the download running, to be finished by hand. */
const store = vi.hoisted(() => ({
  saved: new Map<number, number[]>(),
  listeners: new Set<() => void>(),
  run: null as null | { options: DownloadOptions; finish: () => void; fail: (error: Error) => void },
}));

vi.mock("../../native-audio/webDownloads", () => ({
  isWebStorageAvailable: () => true,
  getWebDownloadedAyahs: async (surah: number) => new Set(store.saved.get(surah) ?? []),
  subscribeToWebDownloadChanges: (listener: () => void) => {
    store.listeners.add(listener);
    return () => store.listeners.delete(listener);
  },
  deleteWebAyahs: async (surah: number) => {
    store.saved.delete(surah);
    store.listeners.forEach((listener) => listener());
  },
  downloadWebAyahs: (surah: number, _qari: string, ayat: number[], options: DownloadOptions) =>
    new Promise<void>((resolve, reject) => {
      options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      store.run = {
        options,
        fail: reject,
        finish: () => {
          store.saved.set(surah, ayat);
          store.listeners.forEach((listener) => listener());
          resolve();
        },
      };
    }),
}));

const setUp = () => renderHook(({ surah }) => useOfflineAyahs(surah, qari), { initialProps: { surah: 1 } });

beforeEach(() => {
  store.saved.clear();
  store.run = null;
});

it("shows how far a download has got, then what is saved", async () => {
  const { result } = setUp();
  act(() => void result.current.download([1, 2]));
  expect(result.current.progress).toEqual({ loaded: 0, total: 2 });
  act(() => store.run?.options.onProgress?.(1, 2));
  expect(result.current.progress).toEqual({ loaded: 1, total: 2 });
  await act(async () => store.run?.finish());
  expect(result.current.progress).toBeNull();
  await waitFor(() => expect([...result.current.downloaded]).toEqual([1, 2]));
});

it("reports a download against its own surah, and goes on when the reader moves away", async () => {
  const { result, rerender } = setUp();
  act(() => void result.current.download([1, 2]));
  rerender({ surah: 2 });
  expect(result.current.progress).toBeNull();
  rerender({ surah: 1 });
  expect(result.current.progress).toEqual({ loaded: 0, total: 2 });
  await act(async () => store.run?.finish());
});

it("does not call a cancelled download a failure", async () => {
  const { result } = setUp();
  act(() => void result.current.download([1, 2]));
  await act(async () => result.current.cancel());
  expect(result.current.progress).toBeNull();
  expect(result.current.error).toBeNull();
});

it("shows a failure until the reader moves on", async () => {
  const { result, rerender } = setUp();
  act(() => void result.current.download([1]));
  await act(async () => store.run?.fail(new Error("no connection")));
  expect(result.current.error).toBe("no connection");
  rerender({ surah: 2 });
  rerender({ surah: 1 });
  expect(result.current.error).toBeNull();
});

it("removes what was saved", async () => {
  store.saved.set(1, [1, 2, 3]);
  const { result } = setUp();
  await waitFor(() => expect(result.current.downloaded.size).toBe(3));
  await act(async () => result.current.remove([1, 2, 3]));
  await waitFor(() => expect(result.current.downloaded.size).toBe(0));
});
