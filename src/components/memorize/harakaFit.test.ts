import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measureHarakaFit } from "./harakaFit";
import { splitWord } from "./letters";

/**
 * jsdom lays nothing out, so widths are given here as Chrome gives them for the
 * IndoPak font: the page sets a stop sign close over the space before it, and a
 * canvas leaves the space its full width. A split "breaks" the word where told to.
 */
const EM = 20;
const WORD_EM = 2;
const SPACE_EM = 0.29;
const SPLIT_EM = 0.2;

let splitChangesShape = false;
beforeEach(() => {
  splitChangesShape = false;
  const measureText = (text: string) => ({ width: (WORD_EM + (text.includes(" ") ? SPACE_EM : 0)) * 64 });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ measureText } as unknown as null);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const isSplit = element.children.length > 1;
    const width = (WORD_EM + (isSplit && splitChangesShape ? SPLIT_EM : 0)) * EM;
    return { fontFamily: "IndoPak Nastaleeq", fontSize: `${EM}px`, width: `${width}px` } as CSSStyleDeclaration;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** The word on the page with its first letter in red, as MarkedWord draws it. */
const drawn = (word: string) => {
  const parts = splitWord(word);
  const element = document.createElement("span");
  const red = document.createElement("b");
  red.textContent = parts[0].text;
  const rest = document.createElement("span");
  rest.textContent = parts.slice(1).map((p) => p.text).join("");
  element.append(red, rest);
  document.body.append(element);
  return { element, parts };
};

describe("measureHarakaFit", () => {
  it.each(["قَبْلِكَ", "قَبْلِكَ ۚ", "سَمْعِهِمْ ؕ", "رَیْبَ ۛۖۚ"])("lets a letter of %s be red alone, stop sign or not", (word) => {
    const { element, parts } = drawn(word);
    expect(measureHarakaFit(element, parts, []).whole).toBe(false);
  });

  it("marks the whole word where colouring a part of it changes its shape", () => {
    splitChangesShape = true;
    const { element, parts } = drawn("قَبْلِكَ ۚ");
    expect(measureHarakaFit(element, parts, []).whole).toBe(true);
  });

  it("leaves nothing behind on the page", () => {
    const { element, parts } = drawn("قَبْلِكَ ۚ");
    measureHarakaFit(element, parts, []);
    expect(document.body.children).toHaveLength(1);
  });
});
