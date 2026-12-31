import { Capacitor } from "@capacitor/core";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAppVersion } from "./appVersion";

vi.mock("@capacitor/app", () => ({ App: { getInfo: async () => ({ version: "1.1", build: "135" }) } }));

describe("useAppVersion", () => {
  it("names the installed app's version and build", async () => {
    vi.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
    const { result } = renderHook(() => useAppVersion());
    await waitFor(() => expect(result.current).toBe("Version 1.1 (135)"));
  });

  it("names the web app by what it was built from", () => {
    expect(renderHook(() => useAppVersion()).result.current).toMatch(/^Web version /);
  });
});
