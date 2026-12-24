import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearAudioCache, clearServiceWorker } from "./cacheUtils";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

it("deletes every cache", async () => {
  const names = new Set(["audio-cache", "quran-text"]);
  vi.stubGlobal("caches", { keys: async () => [...names], delete: async (name: string) => names.delete(name) });
  await clearAudioCache();
  expect(names.size).toBe(0);
});

it("lets go of the service workers", async () => {
  const unregister = vi.fn(async () => true);
  Object.defineProperty(navigator, "serviceWorker", { value: { getRegistrations: async () => [{ unregister }] }, configurable: true });
  await clearServiceWorker();
  expect(unregister).toHaveBeenCalledTimes(1);
});

it("says so when it can't", async () => {
  await expect(clearAudioCache()).rejects.toThrow("Cache API not available");
  await expect(clearServiceWorker()).rejects.toThrow("Service Worker not available");
});
