import { renderHook } from "@testing-library/react";
import type { PointerEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { shouldDismiss, useSheetDrag } from "./useSheetDrag";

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

describe("useSheetDrag", () => {
  const setUp = () => {
    vi.useFakeTimers();
    const panel = document.createElement("div");
    vi.spyOn(panel, "offsetHeight", "get").mockReturnValue(600);
    const onClose = vi.fn();
    const { result } = renderHook(() => useSheetDrag({ current: panel }, onClose));
    const at = (clientY: number, timeStamp: number) =>
      ({ button: 0, pointerId: 1, clientY, timeStamp, currentTarget: { setPointerCapture: () => {} } }) as unknown as PointerEvent<HTMLElement>;
    return { panel, onClose, handle: result.current, at };
  };

  it("follows the finger down, then closes", () => {
    const { panel, onClose, handle, at } = setUp();
    handle.onPointerDown(at(100, 0));
    handle.onPointerMove(at(250, 1000));
    expect(panel.style.transform).toBe("translateY(150px)");
    handle.onPointerUp(at(250, 1000));
    vi.runAllTimers();
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("settles back after a short drag, or one the system took over", () => {
    const { panel, onClose, handle, at } = setUp();
    handle.onPointerDown(at(100, 0));
    handle.onPointerMove(at(120, 1000));
    handle.onPointerUp(at(120, 1000));
    expect(panel.style.transform).toBe("");
    handle.onPointerDown(at(100, 2000));
    handle.onPointerMove(at(400, 3000));
    handle.onPointerCancel(at(400, 3000));
    vi.runAllTimers();
    expect(panel.style.transform).toBe("");
    expect(onClose).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
