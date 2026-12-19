import { describe, expect, it } from "vitest";
import { surahs } from "../../_main/config";
import { pinnedFirst, togglePinned } from "./pins";

describe("pinnedFirst", () => {
  it("keeps pinned surahs in surah order, whichever was pinned first", () => {
    const pinned = [67, 18, 36];
    const order = pinnedFirst(surahs, (s) => pinned.includes(s.number)).map((s) => s.number);
    expect(order.slice(0, 5)).toEqual([18, 36, 67, 1, 2]);
    expect(order).toHaveLength(114);
  });
});

describe("togglePinned", () => {
  it("pins an item and unpins it again", () => {
    expect(togglePinned([], 36)).toEqual([36]);
    expect(togglePinned([36, 67], 36)).toEqual([67]);
  });
});
