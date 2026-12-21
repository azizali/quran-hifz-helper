import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "../ui/Sheet";
import PlaylistEditor from "./PlaylistEditor";

describe("choosing surahs for a playlist", () => {
  beforeEach(() => {
    // The list scrolls to the surah in use, which jsdom can't do.
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(cleanup);

  const renderEditor = () => {
    const onSave = vi.fn();
    render(
      <Sheet open onClose={() => {}}>
        <PlaylistEditor
          draft={{ id: "p", name: "Friday", items: [], days: [], createdAt: 0 }}
          isNew
          currentSelection={{ surahNumber: 2, ayatRange: [1, 5] }}
          onSave={onSave}
          onCancel={() => {}}
        />
      </Sheet>
    );
    const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
    const pick = (field: RegExp, search: string) => {
      tap(field);
      const picker = within(screen.getByRole("dialog", { name: "Choose a surah" }));
      fireEvent.change(picker.getByRole("combobox"), { target: { value: search } });
      fireEvent.click(picker.getAllByRole("option")[0]);
    };
    const savedItems = () => {
      tap("Save");
      return onSave.mock.calls[0][0].items;
    };
    return { tap, pick, savedItems };
  };

  it("opens the same searchable list as the main view", () => {
    const { tap, pick, savedItems } = renderEditor();
    pick(/^Surah \d/, "kahf");
    expect(screen.queryByRole("dialog", { name: "Choose a surah" })).toBeNull();
    tap("Add Al-Kahf");
    expect(savedItems()).toEqual([{ surahNumber: 18, ayatRange: [1, 110] }]);
  });

  it("keeps several surahs in order whichever end is picked", () => {
    const { tap, pick, savedItems } = renderEditor();
    tap("Several surahs");
    pick(/^To surah/, "112");
    pick(/^From surah/, "113");
    pick(/^To surah/, "112");
    tap("Add Al-Ikhlas");
    expect(savedItems()).toEqual([{ surahNumber: 112, ayatRange: [1, 4] }]);
  });
});
