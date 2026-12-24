import { fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDialog } from "./useDialog";

const Dialog = ({ open, onClose, name }: { open: boolean; onClose: () => void; name: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, { open, onClose, modal: true });
  return open ? createPortal(<div ref={ref} tabIndex={-1} role="dialog" aria-label={name} />, document.body) : null;
};

const root = document.createElement("div");
root.id = "root";
beforeEach(() => void document.body.append(root));
afterEach(() => root.remove());

it("keeps the app behind it out of reach until the last one closes", () => {
  const show = (first: boolean, second: boolean) => (
    <>
      <Dialog open={first} onClose={() => {}} name="first" />
      <Dialog open={second} onClose={() => {}} name="second" />
    </>
  );
  const { rerender } = render(show(true, true), { container: root });
  expect(root.hasAttribute("inert")).toBe(true);
  rerender(show(true, false));
  expect(root.hasAttribute("inert")).toBe(true);
  rerender(show(false, false));
  expect(root.hasAttribute("inert")).toBe(false);
});

it("takes the focus, and gives it back to what opened it", () => {
  const show = (open: boolean) => (
    <>
      <button type="button">Open</button>
      <Dialog open={open} onClose={() => {}} name="only" />
    </>
  );
  const { rerender } = render(show(false), { container: root });
  screen.getByRole("button").focus();
  rerender(show(true));
  expect(document.activeElement).toBe(screen.getByRole("dialog"));
  rerender(show(false));
  expect(document.activeElement).toBe(screen.getByRole("button"));
});

it("closes only the one on top with Escape", () => {
  const [first, second] = [vi.fn(), vi.fn()];
  render(
    <>
      <Dialog open onClose={first} name="first" />
      <Dialog open onClose={second} name="second" />
    </>
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
