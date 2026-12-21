import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { closeTopSheet } from "./openSheets";
import { Sheet, SheetHeader } from "./Sheet";

describe("a sheet opened over another", () => {
  afterEach(cleanup);

  const renderStack = () => {
    const closeLower = vi.fn();
    const closeUpper = vi.fn();
    const stack = (upperOpen: boolean) => (
      <Sheet open onClose={closeLower}>
        <SheetHeader title="Lower" />
        <Sheet open={upperOpen} onClose={closeUpper}>
          <SheetHeader title="Upper" />
        </Sheet>
      </Sheet>
    );
    const { rerender } = render(stack(false));
    rerender(stack(true));
    return { closeLower, closeUpper, closeUpperSheet: () => rerender(stack(false)) };
  };

  it("sits beside the lower one on the page, so it can cover the whole screen", () => {
    renderStack();
    const lower = screen.getByRole("dialog", { name: "Lower" });
    expect(lower.contains(screen.getByRole("dialog", { name: "Upper" }))).toBe(false);
  });

  it("is the only one Escape closes", () => {
    const { closeLower, closeUpper, closeUpperSheet } = renderStack();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(closeUpper).toHaveBeenCalledOnce();
    expect(closeLower).not.toHaveBeenCalled();

    closeUpperSheet();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(closeLower).toHaveBeenCalledOnce();
  });

  it("is the one Android's back button closes, and with none open there is nothing to close", () => {
    const { closeLower, closeUpper } = renderStack();
    expect(closeTopSheet()).toBe(true);
    expect(closeUpper).toHaveBeenCalledOnce();
    expect(closeLower).not.toHaveBeenCalled();

    cleanup();
    expect(closeTopSheet()).toBe(false);
  });
});
