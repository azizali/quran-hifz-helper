import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { surahs } from "../../_main/config";
import OfflineStatus from "./OfflineStatus";
import { defaultQariKey } from "./qari";

const offline = vi.hoisted(() => ({ available: true, saved: 0, progress: null as null | { loaded: number; total: number } }));
vi.mock("../hooks/useOfflineAyahs", () => ({
  canSaveOffline: () => offline.available,
  useOfflineAyahs: () => ({
    downloaded: new Set(Array.from({ length: offline.saved }, (_, i) => i + 1)),
    progress: offline.progress,
    avgBytes: 1,
    error: null,
  }),
}));

beforeEach(() => void Object.assign(offline, { available: true, saved: 0, progress: null }));
const show = () =>
  render(<OfflineStatus surah={surahs[0]} qariKey={defaultQariKey} ayatRange={[1, 7]} open={false} onOpenChange={() => {}} />);

it.each([
  ["nothing saved", {}, "Offline: Not offline. Manage downloads.", ""],
  ["part of it saved", { saved: 3 }, "Offline: 3/7 offline. Manage downloads.", "3/7"],
  ["all of it saved", { saved: 7 }, "Offline: 7/7 offline. Manage downloads.", ""],
  ["a download running", { progress: { loaded: 2, total: 7 } }, "Offline: Saving 2/7. Manage downloads.", "2/7"],
])("tells of %s", (_, state, label, text) => {
  Object.assign(offline, state);
  show();
  expect(screen.getByRole("button", { name: label }).textContent).toBe(text);
});

it("is left out where nothing can be saved", () => {
  offline.available = false;
  show();
  expect(screen.queryByRole("button")).toBeNull();
});
