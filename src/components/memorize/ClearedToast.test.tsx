import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ClearedToast from "./ClearedToast";

afterEach(cleanup);
const cleared = { surah: 2, ayah: 8, count: 2, status: undefined, mistakes: { 1: "word" as const } };
const setup = () => {
  const spies = { onUndo: vi.fn(), onDone: vi.fn() };
  render(<ClearedToast cleared={cleared} {...spies} />);
  return spies;
};

describe("ClearedToast", () => {
  it("undoes, and goes away with ×", () => {
    const spies = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(spies.onUndo).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(spies.onDone).toHaveBeenCalledTimes(1);
  });

  it("goes away with a swipe sideways, and stays for a small drag", () => {
    const spies = setup();
    const toast = screen.getByRole("status").firstElementChild!;
    fireEvent.pointerDown(toast, { clientX: 200 });
    fireEvent.pointerMove(toast, { clientX: 230 });
    fireEvent.pointerUp(toast);
    expect(spies.onDone).not.toHaveBeenCalled();
    fireEvent.pointerDown(toast, { clientX: 200 });
    fireEvent.pointerMove(toast, { clientX: 300 });
    fireEvent.pointerUp(toast);
    expect(spies.onDone).toHaveBeenCalledTimes(1);
  });
});
