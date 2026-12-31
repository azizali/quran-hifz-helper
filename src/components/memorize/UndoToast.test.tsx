import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UndoToast from "./UndoToast";

afterEach(cleanup);
const undoable = { message: "Ayah 8: 2 mistakes cleared", surah: 2, statuses: undefined, mistakes: undefined };
const setup = () => {
  const spies = { onUndo: vi.fn(), onDone: vi.fn() };
  render(<UndoToast undoable={undoable} {...spies} />);
  return spies;
};

describe("UndoToast", () => {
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
