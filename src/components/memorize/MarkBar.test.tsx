import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MarkBar from "./MarkBar";

afterEach(cleanup);
const focus = { surah: 112, ayah: 2, revealKey: "112:2" };
const setup = (props: Partial<Parameters<typeof MarkBar>[0]> = {}) => {
  const spies = { onShow: vi.fn(), onHide: vi.fn(), onMark: vi.fn() };
  render(<MarkBar focus={focus} shown={false} status={undefined} {...spies} {...props} />);
  return spies;
};

describe("MarkBar", () => {
  it("marks a hidden ayah without showing it, so a right recitation is one tap", () => {
    const spies = setup();
    fireEvent.click(screen.getByRole("button", { name: /Mark ayah 2 memorized/ }));
    expect(spies.onMark).toHaveBeenCalledWith("memorized");
    expect(spies.onShow).not.toHaveBeenCalled();
  });

  it("offers Show for a hidden ayah, and Hide for a shown one", () => {
    const hidden = setup();
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(hidden.onShow).toHaveBeenCalled();
    cleanup();
    const shown = setup({ shown: true });
    expect(screen.queryByRole("button", { name: "Show" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Hide ayah 2" }));
    expect(shown.onHide).toHaveBeenCalled();
  });

  it("shows which status the ayah has", () => {
    setup({ status: "revise" });
    expect(screen.getByRole("button", { name: /Mark ayah 2 revise/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Mark ayah 2 memorized/ }).getAttribute("aria-pressed")).toBe("false");
  });
});
