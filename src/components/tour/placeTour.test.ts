import { describe, expect, it } from "vitest";
import { around, onScreen, placeCard } from "./placeTour";

const card = { width: 300, height: 200 };
const phone = { width: 390, height: 844 };
const sideways = { width: 844, height: 390 };

describe("around", () => {
  it("lights several parts as one", () => {
    const boxes = [
      { top: 100, left: 10, width: 50, height: 40 },
      { top: 110, left: 200, width: 50, height: 40 },
    ];
    expect(around(boxes)).toEqual({ top: 96, left: 6, width: 248, height: 58 });
    expect(around([])).toBeNull();
  });
});

describe("placeCard", () => {
  it("stands in the middle with nothing lit", () => {
    expect(placeCard(null, card, phone)).toEqual({ top: 322, left: 45 });
  });

  it("goes under what is lit, and stays on the screen", () => {
    expect(placeCard({ top: 10, left: 340, width: 44, height: 44 }, card, phone)).toEqual({ top: 66, left: 78 });
  });

  it("goes above what is lit at the foot of the screen", () => {
    expect(placeCard({ top: 780, left: 8, width: 374, height: 52 }, card, phone).top).toBe(568);
  });

  it("goes beside it on a phone held sideways", () => {
    const lit = { top: 100, left: 8, width: 320, height: 100 };
    expect(placeCard(lit, card, sideways)).toEqual({ top: 100, left: 340 });
  });

  it("comes down from the top over the ayahs, which leaves most of them free", () => {
    expect(placeCard({ top: 180, left: 0, width: 390, height: 600 }, card, phone).top).toBe(12);
  });

  it("covers the foot of a sheet that fills the screen", () => {
    expect(placeCard({ top: 12, left: 0, width: 390, height: 832 }, card, phone).top).toBe(632);
  });
});

describe("onScreen", () => {
  it("lights only what the screen shows", () => {
    expect(onScreen({ top: 700, left: -4, width: 398, height: 500 }, phone)).toEqual({ top: 700, left: 0, width: 390, height: 144 });
    expect(onScreen({ top: 900, left: 0, width: 50, height: 50 }, phone)).toBeNull();
  });
});
