import { describe, expect, it } from "vitest";
import { MAX_PAGE_ZOOM, MIN_PAGE_ZOOM, PAGE_ZOOM_STEPS, clampZoom } from "./useMushafZoom";

describe("clampZoom", () => {
  it("keeps the zoom between the page fitting the screen and three times that", () => {
    expect(clampZoom(0.4)).toBe(MIN_PAGE_ZOOM);
    expect(clampZoom(7)).toBe(MAX_PAGE_ZOOM);
  });

  it("rounds to whole percents, as the badge shows them", () => {
    expect(clampZoom(1.23456)).toBe(1.23);
  });

  it("offers steps from the smallest zoom to the largest, in order", () => {
    expect(PAGE_ZOOM_STEPS[0]).toBe(MIN_PAGE_ZOOM);
    expect(PAGE_ZOOM_STEPS[PAGE_ZOOM_STEPS.length - 1]).toBe(MAX_PAGE_ZOOM);
    expect([...PAGE_ZOOM_STEPS].sort((a, b) => a - b)).toEqual(PAGE_ZOOM_STEPS);
  });
});
