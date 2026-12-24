import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchAudio } from "./fetchAudio";

/** A connection that never answers, but can be stopped. */
const stalled = (_url: string, { signal }: RequestInit) =>
  new Promise<Response>((_, reject) => signal?.addEventListener("abort", () => reject(new Error("aborted"))));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("gives the whole file", async () => {
  vi.stubGlobal("fetch", async () => new Response("audio"));
  expect(await (await fetchAudio("a.mp3")).text()).toBe("audio");
});

it("fails on an answer that is not the file", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await expect(fetchAudio("a.mp3")).rejects.toThrow("HTTP 404");
});

it("gives up on a stalled connection", async () => {
  vi.stubGlobal("fetch", stalled);
  const failed = expect(fetchAudio("a.mp3")).rejects.toThrow("the connection timed out");
  await vi.advanceTimersByTimeAsync(30_000);
  await failed;
});

it("stops when it is cancelled", async () => {
  vi.stubGlobal("fetch", stalled);
  const controller = new AbortController();
  const failed = expect(fetchAudio("a.mp3", controller.signal)).rejects.toThrow("aborted");
  controller.abort();
  await failed;
});
