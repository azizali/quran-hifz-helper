import { describe, expect, it } from "vitest";
import { fitPage, type MeasuredLine } from "./mushafPageFit";

const text = (width: number, mayCentre = false): MeasuredLine => ({ width, isText: true, mayCentre });

describe("fitPage", () => {
  it("measures the page by its median line, not its widest", () => {
    const fit = fitPage([text(300), text(340), text(350), text(360), text(370)]);
    // Median 350; the widest squeezed to 90% would be 333, so the median wins.
    expect(fit.measure).toBe(350);
  });

  it("never squeezes the widest line by more than 10%", () => {
    const fit = fitPage([text(200), text(210), text(220), text(400)]);
    expect(fit.measure).toBe(360);
    expect(fit.lines[3].fitX).toBeCloseTo(0.9);
  });

  it("draws a wider line narrower and a shorter one wider, by at most 6%", () => {
    const fit = fitPage([text(330), text(350), text(370)]);
    expect(fit.lines[2].fitX).toBeCloseTo(350 / 370);
    expect(fit.lines[1].fitX).toBe(1);
    expect(fit.lines[0].fitX).toBeCloseTo(350 / 330);

    const shortLine = fitPage([text(250), text(350), text(350)]).lines[0];
    expect(shortLine.fitX).toBe(1.06);
  });

  it("centres a closing line well short of the widest, and leaves it unscaled", () => {
    const fit = fitPage([text(350), text(360), text(120, true)]);
    expect(fit.lines[2]).toEqual({ short: true, fitX: 1 });
    // A closing line that is nearly full is stretched like any other.
    expect(fitPage([text(350), text(340, true)]).lines[1].short).toBe(false);
  });

  it("leaves banners and the basmala out of the measure and unscaled", () => {
    const basmala: MeasuredLine = { width: 200, isText: false, mayCentre: true };
    const fit = fitPage([basmala, text(340), text(360)]);
    expect(fit.measure).toBe(360);
    expect(fit.lines[0].fitX).toBe(1);
  });

  it("copes with a page that has no lines to measure", () => {
    expect(fitPage([])).toEqual({ measure: 1, lines: [] });
  });
});
