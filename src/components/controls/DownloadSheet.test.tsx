import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import DownloadSheet from "./DownloadSheet";

const setUp = (props: Partial<Parameters<typeof DownloadSheet>[0]> = {}) => {
  const asked = { onDownload: vi.fn(), onCancel: vi.fn(), onRemove: vi.fn(), onClose: vi.fn() };
  render(
    <DownloadSheet
      open
      surahName="Al-Fatihah"
      numberOfAyats={7}
      ayatRange={[1, 7]}
      downloaded={new Set()}
      avgBytes={1024 * 1024}
      progress={null}
      error={null}
      {...asked}
      {...props}
    />
  );
  return asked;
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const long = { surahName: "Al-Baqarah", numberOfAyats: 286 };

it("saves a short surah with one button", () => {
  const { onDownload } = setUp();
  expect(screen.getByText("7 ayahs · about 7.0 MB")).toBeTruthy();
  press("Download surah");
  expect(onDownload).toHaveBeenCalledWith([1, 2, 3, 4, 5, 6, 7]);
});

it("offers to remove a surah that is saved", () => {
  const { onRemove } = setUp({ downloaded: new Set([1, 2, 3, 4, 5, 6, 7]) });
  press("Remove from device");
  expect(onRemove).toHaveBeenCalledWith([1, 2, 3, 4, 5, 6, 7]);
});

it("shows how far it has got, and can be cancelled", () => {
  const { onCancel } = setUp({ progress: { loaded: 2, total: 7 } });
  expect(screen.getByRole("status").textContent).toBe("Downloading 2/7");
  expect(screen.queryByRole("button", { name: "Download surah" })).toBeNull();
  press("Cancel the download");
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it("says why a download stopped", () => {
  setUp({ error: "no connection" });
  expect(screen.getByRole("alert").textContent).toContain("no connection");
});

it("starts a long surah on the range chosen, and fetches only what is missing", () => {
  const { onDownload, onRemove } = setUp({ ...long, ayatRange: [10, 13], downloaded: new Set([11]) });
  press(/^Download 3 ayahs/);
  expect(onDownload).toHaveBeenCalledWith([10, 12, 13]);
  press("Range 10–13");
  press(/^Remove 1 from device/);
  expect(onRemove).toHaveBeenCalledWith([11]);
});

it("picks the next twenty, or ayat one by one", () => {
  const { onDownload } = setUp({ ...long, ayatRange: [1, 286] });
  press("Next 20");
  press(/^Download 20 ayahs/);
  expect(onDownload.mock.calls[0][0]).toHaveLength(20);
  fireEvent.keyDown(screen.getByRole("button", { name: "Ayah 255" }), { key: "Enter" });
  press(/^Download 1 ayah /);
  expect(onDownload).toHaveBeenLastCalledWith([255]);
});
