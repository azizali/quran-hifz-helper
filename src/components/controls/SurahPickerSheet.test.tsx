import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SurahPickerSheet from "./SurahPickerSheet";

const scrolledTo: Element[] = [];
beforeEach(() => {
  localStorage.clear();
  scrolledTo.length = 0;
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    scrolledTo.push(this);
  });
});

const open = (surahNumber: number, pinned: number[] = []) => {
  localStorage.setItem("pinnedSurahs", JSON.stringify(pinned));
  const onPick = vi.fn();
  render(<SurahPickerSheet open onClose={vi.fn()} surahNumber={surahNumber} onPick={onPick} />);
  return onPick;
};
/** The option after the one the list opened at. */
const nextAfterOpening = () => scrolledTo.at(-1)?.closest("li")?.nextElementSibling?.textContent;

describe("SurahPickerSheet", () => {
  it.each([
    ["with no pins", []],
    ["with other surahs pinned", [18, 36]],
    ["with that surah itself pinned", [18, 50]],
  ])("opens at the surah in use, its neighbours around it, %s", (_, pinned) => {
    open(50, pinned);
    expect(scrolledTo).toHaveLength(1);
    expect(scrolledTo[0].textContent).toContain("Qaf");
    expect(nextAfterOpening()).toContain("Adh-Dhariyat");
  });

  it("keeps the pinned surahs on top as shortcuts, in surah order", () => {
    const onPick = open(50, [36, 18]);
    const pinned = within(screen.getByRole("group", { name: "Pinned" })).getAllByRole("option");
    expect(pinned.map((option) => option.textContent)).toEqual([
      expect.stringContaining("Al-Kahf"),
      expect.stringContaining("Ya-Sin"),
    ]);
    fireEvent.click(pinned[1]);
    expect(onPick).toHaveBeenCalledWith(36);
  });

  it("lists each match of a search once, pinned or not", () => {
    open(50, [36]);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "36" } });
    expect(screen.queryByRole("group", { name: "Pinned" })).toBeNull();
    expect(screen.getAllByRole("option").filter((o) => o.textContent?.includes("Ya-Sin"))).toHaveLength(1);
  });
});
