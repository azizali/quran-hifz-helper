import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { protectSavedData } from "./protectSavedData";

const persist = vi.fn(async () => true);
const persisted = vi.fn(async () => false);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  Object.defineProperty(navigator, "storage", { value: { persist, persisted }, configurable: true });
});
afterEach(() => void Reflect.deleteProperty(navigator, "storage"));

it("asks once the reader has made something", async () => {
  await protectSavedData();
  expect(persist).not.toHaveBeenCalled();
  localStorage.setItem("bookmarks", "[]");
  await protectSavedData();
  expect(persist).toHaveBeenCalledTimes(1);
});

it("does not ask again when it is granted, nor fail where it can't be asked", async () => {
  localStorage.setItem("memorization", "{}");
  persisted.mockResolvedValueOnce(true);
  await protectSavedData();
  expect(persist).not.toHaveBeenCalled();
  Object.defineProperty(navigator, "storage", { value: undefined, configurable: true });
  await expect(protectSavedData()).resolves.toBeUndefined();
});
