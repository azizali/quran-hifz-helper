import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { audio, resetAudio } from "../test/fakePlayer";
import { stubPhoneLayout, yOfAyah } from "../test/phoneLayout";
import QuranApp from "./Player";

vi.mock("./hooks/useQuranPlayer", async () => ({ default: (await import("../test/fakePlayer")).useFakePlayer }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("pageLayout", JSON.stringify("madani15"));
  resetAudio();
  stubPhoneLayout();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Sets To to the last ayah, then From to 1: back to the whole surah. (From first would show ayah 1.) */
const chooseWholeSurah = () => {
  const to = document.querySelector<HTMLSelectElement>("#range-to")!;
  fireEvent.change(to, { target: { value: to.options[to.options.length - 1].value } });
  fireEvent.change(document.querySelector("#range-from")!, { target: { value: "1" } });
};
const surahField = () => document.querySelector<HTMLButtonElement>("#surah")!.textContent;
const rangeFields = () => [
  document.querySelector<HTMLSelectElement>("#range-from")!.value,
  document.querySelector<HTMLSelectElement>("#range-to")!.value,
];
const pages = () => document.querySelector<HTMLElement>(".mushaf")!;
const opened = () => screen.findAllByText(/77\. Al-Mursalat/);

/** The reader scrolls on into An-Naba, and stops there. */
const readOnIntoAnNaba = async () => {
  fireEvent.wheel(pages());
  pages().scrollTop = yOfAyah(78, 1) + 100;
  fireEvent.scroll(pages());
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
};

describe("the surah fields on mushaf pages", () => {
  it("follow the reader into the next surah, so Play plays what is read", async () => {
    render(<QuranApp />);
    await opened();
    await readOnIntoAnNaba();
    expect(surahField()).toBe("78. An-Naba");
    expect(rangeFields()).toEqual(["1", "40"]);
    expect(pages().scrollTop).toBe(yOfAyah(78, 1) + 100);
  });

  it("keep a chosen range, and the pages offer the way back to it", async () => {
    localStorage.setItem("ayatRange", "[5,12]");
    render(<QuranApp />);
    await opened();
    await readOnIntoAnNaba();
    expect(surahField()).toBe("77. Al-Mursalat");
    expect(rangeFields()).toEqual(["5", "12"]);
    expect(screen.getByRole("button", { name: "Back to Al-Mursalat 5" })).toBeTruthy();
  });

  it("take the surah being read once the chosen range is cleared", async () => {
    localStorage.setItem("ayatRange", "[5,12]");
    render(<QuranApp />);
    await opened();
    await readOnIntoAnNaba();
    chooseWholeSurah();
    expect(surahField()).toBe("78. An-Naba");
    expect(rangeFields()).toEqual(["1", "40"]);
    expect(screen.queryByRole("button", { name: /^Back to/ })).toBeNull();
  });

  it("take the surah being read once a marked start is cleared", async () => {
    render(<QuranApp />);
    await opened();
    fireEvent.click(document.querySelector('.mushaf-ayah[data-surah="77"][data-ayah="5"] .w')!);
    await readOnIntoAnNaba();
    expect(surahField()).toBe("77. Al-Mursalat");
    fireEvent.click(screen.getByRole("button", { name: "Clear the start at ayah 5" }));
    expect(surahField()).toBe("78. An-Naba");
  });

  it("keep the surah whose audio is under way when the range is cleared", async () => {
    localStorage.setItem("ayatRange", "[5,12]");
    Object.assign(audio, { hasStarted: true });
    render(<QuranApp />);
    await opened();
    await readOnIntoAnNaba();
    chooseWholeSurah();
    expect(surahField()).toBe("77. Al-Mursalat");
  });

  it("keep the surah whose audio is under way, even paused", async () => {
    Object.assign(audio, { hasStarted: true });
    render(<QuranApp />);
    await opened();
    await readOnIntoAnNaba();
    expect(surahField()).toBe("77. Al-Mursalat");
  });

  it("go to the surah above when one of its ayat is tapped, and the page stays still", async () => {
    render(<QuranApp />);
    await opened();
    const top = pages().scrollTop;
    fireEvent.click(document.querySelector('.mushaf-ayah[data-surah="76"][data-ayah="31"] .w')!);
    expect(surahField()).toBe("76. Al-Insan");
    expect(screen.getByText("From 31")).toBeTruthy();
    expect(pages().scrollTop).toBe(top);
  });
});
