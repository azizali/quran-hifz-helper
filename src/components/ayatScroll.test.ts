import { describe, expect, it, vi } from "vitest";
import { scrollTrackIntoView } from "./ayatScroll";

describe("scrollTrackIntoView", () => {
  const listWith = (follow: string | null) => {
    const list = document.createElement("div");
    list.setAttribute("data-ayat-list", "");
    if (follow) list.dataset.follow = follow;
    const row = document.createElement("span");
    row.dataset.trackUrl = "https://example.com/067005.mp3";
    list.append(row);
    document.body.append(list);
    // Off screen, below the list.
    row.getBoundingClientRect = () => ({ top: 900, bottom: 930, height: 30, left: 0, right: 10 }) as DOMRect;
    list.getBoundingClientRect = () => ({ top: 0, bottom: 500, height: 500, left: 0, right: 400 }) as DOMRect;
    list.scrollTo = vi.fn();
    return list;
  };

  it("brings the playing ayah into view", () => {
    const list = listWith(null);
    scrollTrackIntoView("https://example.com/067005.mp3");
    expect(list.scrollTo).toHaveBeenCalled();
    list.remove();
  });

  it("leaves a list alone once its reader has scrolled away", () => {
    const list = listWith("off");
    scrollTrackIntoView("https://example.com/067005.mp3");
    expect(list.scrollTo).not.toHaveBeenCalled();
    list.remove();
  });
});
