import { describe, expect, it } from "vitest";
import { shouldDismiss } from "./useSheetDrag";

describe("shouldDismiss", () => {
  it("keeps the sheet after a short, slow drag", () => {
    expect(shouldDismiss(30, 0.1, 600)).toBe(false);
  });

  it("closes after a long drag down", () => {
    expect(shouldDismiss(120, 0, 600)).toBe(true);
  });

  it("closes a short sheet after a third of its height", () => {
    expect(shouldDismiss(70, 0, 180)).toBe(true);
  });

  it("closes on a quick flick down", () => {
    expect(shouldDismiss(20, 1.2, 600)).toBe(true);
  });

  it("never closes on a drag up", () => {
    expect(shouldDismiss(-50, 2, 600)).toBe(false);
  });
});
