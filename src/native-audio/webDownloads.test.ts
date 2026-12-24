import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultQariKey as qari } from "../components/controls/qari";
import { deleteWebAyahs, downloadWebAyahs, getWebDownloadedAyahs, subscribeToWebDownloadChanges } from "./webDownloads";

const saved = new Map<string, Response>();
const cache = {
  keys: async () => [...saved.keys()].map((url) => ({ url })),
  match: async (url: string) => saved.get(url),
  put: async (url: string, response: Response) => void saved.set(url, response),
  delete: async (url: string) => saved.delete(url),
};
const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response("audio"));
const onChange = vi.fn();
let unsubscribe = () => {};

beforeEach(() => {
  saved.clear();
  fetchMock.mockClear();
  onChange.mockClear();
  vi.stubGlobal("caches", { open: async () => cache });
  vi.stubGlobal("fetch", fetchMock);
  unsubscribe = subscribeToWebDownloadChanges(onChange);
});
afterEach(() => {
  unsubscribe();
  vi.unstubAllGlobals();
});

const savedAyat = async () => [...(await getWebDownloadedAyahs(1, qari, 7))];

it("saves ayat, reports each, and fetches none twice", async () => {
  const onProgress = vi.fn();
  await downloadWebAyahs(1, qari, [2, 3], { onProgress });
  expect(await savedAyat()).toEqual([2, 3]);
  expect(onProgress.mock.calls).toEqual([[0, 2], [1, 2], [2, 2]]);
  expect(onChange).toHaveBeenCalledWith("added");
  await downloadWebAyahs(1, qari, [2, 3, 4]);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("keeps the ayat saved before a failure, and says so", async () => {
  fetchMock.mockResolvedValueOnce(new Response("audio")).mockResolvedValueOnce(new Response("", { status: 500 }));
  await expect(downloadWebAyahs(1, qari, [1, 2])).rejects.toThrow("HTTP 500");
  expect(await savedAyat()).toEqual([1]);
  expect(onChange).toHaveBeenCalledTimes(1);
});

it("removes ayat", async () => {
  await downloadWebAyahs(1, qari, [1, 2]);
  await deleteWebAyahs(1, qari, [1]);
  expect(await savedAyat()).toEqual([2]);
  expect(onChange).toHaveBeenLastCalledWith("removed");
});

it("has nothing saved where the browser has no storage", async () => {
  vi.stubGlobal("caches", undefined);
  expect(await savedAyat()).toEqual([]);
});
