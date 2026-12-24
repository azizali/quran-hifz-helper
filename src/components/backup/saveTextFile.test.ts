import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const device = vi.hoisted(() => ({ native: false, share: vi.fn(), writeFile: vi.fn(async () => ({ uri: "file:///cache/b.txt" })) }));
vi.mock("../../_main/platform", () => ({ isNativePlatform: () => device.native }));
vi.mock("@capacitor/share", () => ({ Share: { share: device.share } }));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
  Filesystem: { writeFile: device.writeFile },
}));
import { saveTextFile } from "./saveTextFile";

const click = vi.fn();
const browserShare = vi.fn();
const useBrowser = ({ touch, canShare = true }: { touch: boolean; canShare?: boolean }) => {
  vi.stubGlobal("matchMedia", () => ({ matches: touch }));
  Object.assign(navigator, { canShare: () => canShare, share: browserShare });
};

beforeEach(() => {
  device.native = false;
  for (const fake of [device.share, device.writeFile, click, browserShare]) fake.mockClear();
  browserShare.mockResolvedValue(undefined);
  Object.assign(URL, { createObjectURL: () => "blob:backup", revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("in a browser", () => {
  it("downloads on a computer", async () => {
    useBrowser({ touch: false });
    expect(await saveTextFile("b.txt", "hello")).toBe("downloaded");
    expect(click).toHaveBeenCalledTimes(1);
    expect(browserShare).not.toHaveBeenCalled();
  });

  it("shares on a phone, as plain text", async () => {
    useBrowser({ touch: true });
    expect(await saveTextFile("b.txt", "hello")).toBe("shared");
    const [file] = browserShare.mock.calls[0][0].files as File[];
    expect([file.name, file.type]).toEqual(["b.txt", "text/plain"]);
  });

  it("downloads on a phone whose browser can't share files, or will not", async () => {
    useBrowser({ touch: true, canShare: false });
    expect(await saveTextFile("b.txt", "hello")).toBe("downloaded");
    useBrowser({ touch: true });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    browserShare.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    expect(await saveTextFile("b.txt", "hello")).toBe("downloaded");
  });

  it("saves nothing when the reader closes the share sheet", async () => {
    useBrowser({ touch: true });
    browserShare.mockRejectedValueOnce(new DOMException("closed", "AbortError"));
    expect(await saveTextFile("b.txt", "hello")).toBe("cancelled");
    expect(click).not.toHaveBeenCalled();
  });
});

describe("in the phone apps", () => {
  beforeEach(() => {
    device.native = true;
  });

  it("shares the file it wrote", async () => {
    device.share.mockResolvedValueOnce({});
    expect(await saveTextFile("b.txt", "hello")).toBe("shared");
    expect(device.writeFile).toHaveBeenCalledWith(expect.objectContaining({ path: "b.txt", data: "hello", directory: "CACHE" }));
    expect(device.share).toHaveBeenCalledWith(expect.objectContaining({ files: ["file:///cache/b.txt"] }));
  });

  it("tells a closed share sheet from a failure", async () => {
    device.share.mockRejectedValueOnce(new Error("Share canceled"));
    expect(await saveTextFile("b.txt", "hello")).toBe("cancelled");
    device.share.mockRejectedValueOnce(new Error("broken"));
    await expect(saveTextFile("b.txt", "hello")).rejects.toThrow("broken");
  });
});
