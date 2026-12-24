import { beforeEach, expect, it, vi } from "vitest";
import { defaultQariKey as qari } from "../components/controls/qari";

const files = new Map<string, string>();
/** Writes to the manifest running at the same time, which would damage it. */
const writing = { now: 0, most: 0 };

vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "ios" } }));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Data: "DATA", LibraryNoCloud: "LIBRARY_NO_CLOUD" },
  Encoding: { UTF8: "utf8" },
  Filesystem: {
    readFile: async ({ path }: { path: string }) => {
      if (!files.has(path)) throw new Error("missing");
      return { data: files.get(path) };
    },
    writeFile: async ({ path, data }: { path: string; data: string }) => {
      if (path.endsWith("manifest.json")) {
        writing.most = Math.max(writing.most, ++writing.now);
        await new Promise((resolve) => setTimeout(resolve, 1));
        writing.now--;
      }
      files.set(path, data);
    },
    deleteFile: async ({ path }: { path: string }) => void files.delete(path),
    getUri: async ({ path }: { path: string }) => ({ uri: `file:///app/My%20Files/${path}` }),
  },
}));

const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => new Response("audio"));

/** The app opened anew: nothing is remembered but the files. */
const openApp = () => {
  vi.resetModules();
  return import("./downloadManager");
};

beforeEach(() => {
  files.clear();
  Object.assign(writing, { now: 0, most: 0 });
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

const audioFiles = () => [...files.keys()].filter((path) => path.endsWith(".mp3"));

it("still has the ayat after the app is opened again", async () => {
  await (await openApp()).downloadAyahs(1, qari, [1, 2]);
  const app = await openApp();
  expect([...(await app.getDownloadedAyahs(1, qari))]).toEqual([1, 2]);
  expect(await app.getAverageAyahBytes(1, qari)).toBe("audio".length);
  expect(await app.getAverageAyahBytes(2, qari)).toBeNull();
  await app.downloadAyahs(1, qari, [1, 2]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("gives the player paths it can open", async () => {
  const app = await openApp();
  expect((await app.getLocalPaths()).size).toBe(0);
  await app.downloadAyahs(1, qari, [1]);
  expect([...(await app.getLocalPaths()).values()]).toEqual([`/app/My Files/downloads/audio/${qari}_001001.mp3`]);
});

it("keeps both of two surahs saved at once", async () => {
  const app = await openApp();
  await Promise.all([app.downloadAyahs(1, qari, [1, 2, 3]), app.downloadAyahs(112, qari, [1, 2, 3])]);
  expect(writing.most).toBe(1);
  const again = await openApp();
  expect((await again.getDownloadedAyahs(1, qari)).size).toBe(3);
  expect((await again.getDownloadedAyahs(112, qari)).size).toBe(3);
});

it("keeps what was saved before a failure", async () => {
  fetchMock.mockResolvedValueOnce(new Response("audio")).mockResolvedValueOnce(new Response("", { status: 500 }));
  const app = await openApp();
  const onChange = vi.fn();
  app.subscribeToDownloadChanges(onChange);
  await expect(app.downloadAyahs(1, qari, [1, 2])).rejects.toThrow("HTTP 500");
  expect([...(await app.getDownloadedAyahs(1, qari))]).toEqual([1]);
  expect(onChange).toHaveBeenCalledWith("added");
});

it("deletes the files along with their entries", async () => {
  const app = await openApp();
  await app.downloadAyahs(1, qari, [1, 2]);
  await app.deleteAyahs(1, qari, [1, 5]);
  expect(audioFiles()).toEqual([`downloads/audio/${qari}_001002.mp3`]);
  expect([...(await (await openApp()).getDownloadedAyahs(1, qari))]).toEqual([2]);
});

it("starts empty when the list of files is damaged", async () => {
  files.set("downloads/manifest.json", "{broken");
  expect((await (await openApp()).getDownloadedAyahs(1, qari)).size).toBe(0);
});
