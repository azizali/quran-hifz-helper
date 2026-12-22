import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MushafPage, type PageView } from "./MushafPage";
import { toMushafPages } from "./mushafLayouts";

const [page] = toMushafPages(
  [{ p: 3, j: 1, lines: [[1, 2, 8, "مَن|يَقُولُ|#٨|يُخَٰدِعُونَ"], [2, 2, 9, "ٱللَّهَ|#٩"]] }],
  [7, 286]
);
const view = (memorize?: PageView["memorize"]): PageView => ({
  script: "uthmani",
  stateOf: () => "in",
  trackUrlOf: () => undefined,
  memorize,
});
const memorize: NonNullable<PageView["memorize"]> = {
  statusOf: (_, ayah) => (ayah === 9 ? "revise" : undefined),
  mistakesOf: (_, ayah) => (ayah === 9 ? { 1: "word" } : undefined),
  marking: null,
  focus: null,
};

describe("MushafPage in Memorize mode", () => {
  it("shows an ayah's status on both of its lines and the mistake on its word", () => {
    const { container } = render(<MushafPage page={page} view={view(memorize)} active="" />);
    expect(container.querySelectorAll('[data-ayah="9"][data-status="revise"]')).toHaveLength(2);
    const marked = container.querySelectorAll("[data-mistake]");
    expect([...marked].map((el) => el.textContent)).toEqual(["ٱللَّهَ"]);
    expect(container.querySelector('[data-ayah="9"] [role="button"]')?.getAttribute("aria-label")).toMatch(
      /^Ayah 9: to revise, 1 mistake\./
    );
  });

  it("makes the words of a shown ayah buttons, and none of a hidden one", () => {
    const hiding: PageView = { ...view(memorize), stateOf: (_, ayah) => (ayah === 8 ? "concealed" : "in") };
    const { container } = render(<MushafPage page={page} view={hiding} active="" />);
    expect(container.querySelectorAll('[data-ayah="9"] [data-word][role="button"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-ayah="8"] [data-word][role="button"]')).toHaveLength(0);
  });

  it("points out the focused ayah on each of its lines", () => {
    const focused = view({ ...memorize, focus: { surah: 2, ayah: 9, revealKey: "2:9" } });
    const { container } = render(<MushafPage page={page} view={focused} active="" />);
    const focusedAyat = [...container.querySelectorAll('[data-focused="true"]')].map((el) => el.getAttribute("data-ayah"));
    expect(focusedAyat).toEqual(["9", "9"]);
  });

  it("shows neither while reading", () => {
    const { container } = render(<MushafPage page={page} view={view()} active="" />);
    expect(container.querySelector("[data-status], [data-mistake], [data-word]")).toBeNull();
  });
});
