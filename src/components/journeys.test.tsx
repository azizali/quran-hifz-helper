import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { audio, resetAudio } from "../test/fakePlayer";
import { stubPhoneLayout } from "../test/phoneLayout";
import { audioBorrower } from "./hooks/audioBorrower";
import QuranApp from "./Player";
import { loadAyahSound } from "./words/ayahSound";

/** The whole app, used the ways docs/user-personas.md tells of. Only the sound is a fake. */

vi.mock("./hooks/useQuranPlayer", async () => ({ default: (await import("../test/fakePlayer")).useFakePlayer }));

vi.mock("./words/ayahSound", () => ({ loadAyahSound: vi.fn() }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("surahNumber", "1");
  localStorage.setItem("ayatRange", "[1,7]");
  resetAudio();
  stubPhoneLayout();
  Element.prototype.scrollIntoView = vi.fn(); // jsdom has neither
  Element.prototype.scrollTo = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const open = async () => {
  const app = render(<QuranApp />);
  await screen.findByText(/ٱلۡعَٰلَمِينَ|ٱلْعَـٰلَمِينَ|ٱلْعَٰلَمِينَ|ٱلۡعَـٰلَمِينَ/);
  return app;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const row = (n: number) => document.querySelector<HTMLElement>(`[data-ayat-list] [data-ayat="${n}"]`)!;
const sheet = () => within(screen.getByRole("dialog"));
const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? "null");
const surahField = () => document.querySelector("#surah")?.textContent;

describe("the reader", () => {
  it("opens a surah by its name and reads it, with no sound", async () => {
    await open();
    fireEvent.click(document.querySelector("#surah")!);
    fireEvent.change(sheet().getByRole("combobox"), { target: { value: "ikhlas" } });
    fireEvent.keyDown(sheet().getByRole("combobox"), { key: "Enter" });
    expect(surahField()).toBe("112. Al-Ikhlas");
    await waitFor(() => expect(document.querySelectorAll("[data-ayat-list] .ayat-arabic")).toHaveLength(4));
    expect(audio.handlePlay).not.toHaveBeenCalled();
  });

  it("sets how the text looks, and finds it so the next time", async () => {
    const app = await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    press("Larger text");
    press("Dark");
    fireEvent.change(sheet().getByLabelText(/^Translation/), { target: { value: "" } });
    expect(document.querySelector(".ayat-translation")).toBeNull();
    expect(document.documentElement.dataset.theme).toBe("dark");
    app.unmount();
    await open();
    expect(document.querySelector<HTMLElement>("[data-ayat-list]")!.style.getPropertyValue("--ayah-scale")).toBe("1.15");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("turns on tajweed colours beside Uthmani, the script that has them", async () => {
    localStorage.setItem("quranScript", '"naskh"');
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    const tajweed = () => sheet().getByRole<HTMLInputElement>("switch", { name: /^Tajweed colours/ });
    expect(tajweed().checked).toBe(false);
    fireEvent.click(tajweed());
    expect(tajweed().checked).toBe(true);
    expect(sheet().getByRole<HTMLInputElement>("radio", { name: /^Uthmani/ }).checked).toBe(true);
    fireEvent.click(sheet().getByRole("radio", { name: /^IndoPak\s*South/ }));
    expect(tajweed().checked).toBe(false);
  });

  it("shows only the chosen layout's settings, and comes back to the same mushaf", async () => {
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    const pick = (name: RegExp) => fireEvent.click(sheet().getByRole("radio", { name }));
    expect(sheet().queryByRole("group", { name: "Page colour" })).toBeNull();
    pick(/^Mushaf pages/);
    expect(sheet().queryByRole("group", { name: "Script" })).toBeNull();
    expect(sheet().queryByRole("combobox", { name: "Translation" })).toBeNull();
    pick(/^IndoPak mushaf, 16/);
    pick(/^Ayah by ayah/);
    expect(sheet().getByRole("group", { name: "Script" })).toBeTruthy();
    pick(/^Mushaf pages/);
    expect(sheet().getByRole<HTMLInputElement>("radio", { name: /^IndoPak mushaf, 16/ }).checked).toBe(true);
  });

  it("marks a whole surah memorized from its counts, and undoes it", async () => {
    await open();
    press("Memorize");
    press(/^Mark the whole surah: 0 memorized/);
    fireEvent.click(sheet().getByRole("button", { name: "Mark whole surah memorized" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button(/^Mark the whole surah: 7 memorized/)).toBeTruthy();
    expect(screen.getByText("Al-Fatihah marked memorized")).toBeTruthy();
    press("Undo");
    expect(button(/^Mark the whole surah: 0 memorized/)).toBeTruthy();
  });

  it("hides the controls for more room, and brings them back", async () => {
    await open();
    press("Focus: hide the controls");
    expect(document.querySelector(".app-shell")!.getAttribute("data-controls")).toBe("hidden");
    fireEvent.click(screen.getAllByRole("button", { name: "Show controls" })[0]);
    expect(document.querySelector(".app-shell")!.getAttribute("data-controls")).toBe("shown");
  });

  it("takes the tour again from the text sheet, with the controls it points at", async () => {
    localStorage.setItem("controlsHidden", "true");
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    press("Take the tour");
    expect(screen.getByRole("dialog", { name: "Welcome to Hifz Helper" })).toBeTruthy();
    expect(document.querySelector(".app-shell")!.getAttribute("data-controls")).toBe("shown");
  });
});

describe("the new reader on the tour", () => {
  const step = () => document.querySelector(".tour-card h2")?.textContent;
  const reach = (title: string) => waitFor(() => expect(step()).toBe(title));
  const tap = (selector: string) => fireEvent.click(document.querySelector(selector)!);
  const takeTour = async () => {
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    press("Take the tour");
    press("Let’s start");
  };
  const skipTo = async (title: string) => {
    while (step() !== title) press("Skip part");
    await reach(title);
  };

  it("opens the real lists, and keeps the surah, mushaf and reciter picked on the way", async () => {
    await takeTour();
    await reach("Open the surahs");
    tap("#surah");
    await reach("Pick a surah");
    fireEvent.click(screen.getByRole("option", { name: /Al-Ikhlas/ }));
    await reach("Make the page yours");
    tap('[data-tour="text"]');
    await reach("Try a printed mushaf");
    fireEvent.click(screen.getByRole("radio", { name: /^Mushaf pages/ }));
    await reach("Pick your mushaf");
    fireEvent.click(screen.getByRole("radio", { name: /^IndoPak mushaf, 16/ }));
    press("Next");
    await reach("Pick its colour");
    press("Next");
    await reach("Pages, or ayah by ayah?");
    press("Next"); // the pages have no script to pick
    await reach("Light or dark");
    press("Next");
    await reach("See the reciters");
    expect(document.querySelector("[data-sheet]")).toBeNull();
    tap('[data-tour="reciter"]');
    await reach("Pick a reciter");
    const other = screen.getAllByRole<HTMLInputElement>("radio").find((radio) => !radio.checked)!;
    const name = other.closest("label")!.textContent!;
    fireEvent.click(other);
    await reach("Choose where to start");

    expect(surahField()).toBe("112. Al-Ikhlas");
    expect(saved("pageLayout")).toBe("indopak16");
    expect(name).toContain(button(/^Reciter:/).getAttribute("title"));
  });

  it("chooses words of an ayah, then tests the memory and comes back to reading", async () => {
    vi.mocked(loadAyahSound).mockResolvedValue({ samples: new Float32Array(20_000).fill(0.5), sampleRate: 1000 });
    await takeTour();
    await skipTo("Stuck on a few words?");
    fireEvent.click(row(2));
    await reach("Go into the ayah");
    press("Choose words of this ayah to repeat");
    await reach("Tap the first word");
    tap('[data-ayat="2"] [data-word="1"]');
    await reach("Tap the last word");
    tap('[data-ayat="2"] [data-word="2"]');
    await reach("Hear them on a loop");
    press("Next");
    await reach("Back to whole ayahs");
    press("Clear: stop choosing words");
    await reach("Test yourself");
    press("Memorize");
    await reach("Recite, then check");
    tap('[data-ayat="1"] .ayat-arabic');
    await reach("Mark what went wrong");
    press("Next");
    press("Next");
    await reach("See how far you are");
    press("Next");
    await reach("Back to reading");
    press("Read");
    await reach("Play several surahs");
    tap('[data-tour="playlists"]');
    await reach("Plan your week");
    press("Next");
    await reach("Keep your place");
    expect(document.querySelector("[data-sheet]")).toBeNull();
  });

  it("pauses what plays before it asks for a tap on an ayah", async () => {
    await takeTour();
    audio.isPlaying = true;
    await skipTo("See the reciters");
    press("Next");
    expect(audio.handlePause).toHaveBeenCalled();
  });
});

describe("the reader with a question", () => {
  it("finds the version and how to reach the creator in the text sheet", async () => {
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    expect(sheet().getByRole("link", { name: "Contact" }).getAttribute("href")).toBe("https://azizali.com/contact");
    expect(sheet().getByText(/^Hifz Helper · Web version /)).toBeTruthy();
  });
});

describe("the reader who taps an ayah by accident", () => {
  const range = () => ["from", "to"].map((end) => document.querySelector<HTMLSelectElement>(`#range-${end}`)!.value);

  it("clears a tapped ayah", async () => {
    await open();
    fireEvent.click(row(3));
    expect(row(3).dataset.active).toBe("true");
    press("Clear the start at ayah 3");
    expect(row(3).dataset.active).toBeUndefined();
    expect(screen.queryByRole("button", { name: /^Clear/ })).toBeNull();
  });

  it("clears an ayah tapped twice, and stays at the same place in the surah", async () => {
    await open();
    fireEvent.click(row(3));
    fireEvent.click(row(3));
    expect(range()).toEqual(["3", "3"]);
    const list = document.querySelector<HTMLElement>("[data-ayat-list]")!;
    const scrolled = vi.spyOn(list, "scrollTop", "set").mockClear(); // stubPhoneLayout may have it already
    press("Clear the range: the whole surah");
    expect(range()).toEqual(["1", "7"]);
    expect(scrolled).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /^Clear/ })).toBeNull();
  });

  it("clears it with the controls hidden too", async () => {
    localStorage.setItem("controlsHidden", "true");
    await open();
    fireEvent.click(row(3));
    const rail = within(screen.getByRole("navigation", { name: "Playback" }));
    fireEvent.click(rail.getByRole("button", { name: "Clear the start at ayah 3" }));
    expect(row(3).dataset.active).toBeUndefined();
    expect(rail.queryByRole("button", { name: /^Clear/ })).toBeNull();
  });
});

describe("the listener", () => {
  it("keeps the same reciter with a tap on the name, which closes the list as any other does", async () => {
    await open();
    press(/^Reciter:/);
    fireEvent.click(sheet().getAllByRole<HTMLInputElement>("radio").find((radio) => radio.checked)!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("taps two ayat for a range, and keeps it as a bookmark", async () => {
    const app = await open();
    fireEvent.click(row(2));
    fireEvent.click(row(5));
    expect(document.querySelector<HTMLSelectElement>("#range-from")!.value).toBe("2");
    expect(document.querySelector<HTMLSelectElement>("#range-to")!.value).toBe("5");
    press(/^Bookmark/);
    expect(saved("bookmarks")).toMatchObject([{ surahNumber: 1, ayatRange: [2, 5] }]);
    app.unmount();
    localStorage.setItem("surahNumber", "112");
    localStorage.setItem("ayatRange", "[1,4]");
    render(<QuranApp />);
    press(/bookmarks?\b.*(open|see|saved)|(open|see|saved).*bookmark/i);
    press("Open Al-Fatihah 2–5");
    expect(surahField()).toBe("1. Al-Fatihah");
  });

  it("moves to a tapped ayah while the recitation plays", async () => {
    Object.assign(audio, { isPlaying: true, hasStarted: true });
    await open();
    fireEvent.click(row(4));
    expect(audio.handleAyatClick).toHaveBeenCalledTimes(1);
  });

  it("chooses a reciter", async () => {
    await open();
    press(/^Reciter/);
    const other = sheet().getAllByRole<HTMLInputElement>("radio").find((radio) => !radio.checked)!;
    const name = other.closest("label")!.querySelector("span")!.textContent!;
    fireEvent.click(other);
    expect(screen.queryByRole("dialog")).toBeNull();
    const [firstName] = name.split(" ");
    expect(button(/^Reciter/).getAttribute("aria-label")).toContain(firstName);
  });

  it("is told when the sound can't be loaded, and can try again", async () => {
    audio.buildError = "No connection";
    await open();
    expect(screen.getByText("No connection")).toBeTruthy();
    press("Retry");
    expect(audio.retryAudioBuild).toHaveBeenCalledTimes(1);
  });

  it("plays a juz as a playlist, passage by passage, and goes back to a surah", async () => {
    await open();
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    press(/^Juz 30,/);
    fireEvent.click(sheet().getByRole("button", { name: "Play" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelectorAll("[data-passage]")).toHaveLength(37);
    // Nothing sounds yet, so a tap on an ayah only marks where Play starts, and says so.
    expect(button("Start from An-Naba ayah 2")).toBeTruthy();
    press("Next passage");
    expect(button(/passage 2 of 37/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Surah" }));
    expect(surahField()).toBe("79. An-Nazi'at");
  });

  it("makes a playlist from a recommended one, and deletes it", async () => {
    await open();
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    fireEvent.click(within(screen.getByRole("list", { name: "Recommended" })).getAllByRole("button", { name: /^See passages of/ })[0]);
    press("Copy and edit");
    press(/^Save/);
    expect(saved("playlists")).toHaveLength(1);
    press("Delete playlist");
    press("Delete");
    expect(saved("playlists")).toEqual([]);
  });
});

describe("a playlist planned for a day", () => {
  const thursday = new Date(2026, 0, 1, 12);
  const plan = (days: number[]) =>
    localStorage.setItem(
      "playlists",
      JSON.stringify([{ id: "p", name: "Thursday revision", items: [{ surahNumber: 112, ayatRange: [1, 4] }], days, createdAt: 1 }])
    );
  const flagged = () => screen.queryByRole("tab", { name: /^Playlist.*1 planned for today/ });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(thursday);
  });
  afterEach(() => vi.useRealTimers());

  it("is flagged on its day, also while a playlist plays", async () => {
    plan([4]);
    await open();
    expect(flagged()).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    press(/^Juz 30,/);
    fireEvent.click(sheet().getByRole("button", { name: "Play" }));
    expect(flagged()).toBeTruthy();
    expect(flagged()!.textContent).toContain("1");
  });

  it("is flagged when its day comes with the app left open", async () => {
    vi.setSystemTime(new Date(2025, 11, 31, 23, 50));
    plan([4]);
    await open();
    expect(flagged()).toBeNull();
    vi.setSystemTime(thursday);
    fireEvent(document, new Event("visibilitychange"));
    expect(flagged()).toBeTruthy();
  });
});

describe("on printed mushaf pages", () => {
  beforeEach(() => localStorage.setItem("pageLayout", '"madani15"'));

  it("plays a playlist, and marks its ayat one after another", async () => {
    render(<QuranApp />);
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    press(/^Juz 30,/);
    fireEvent.click(sheet().getByRole("button", { name: "Play" }));
    await waitFor(() => expect(document.querySelector('.mushaf-ayah[data-surah="78"][data-ayah="1"]')).toBeTruthy());
    press("Memorize");
    press("Mark ayah 1 memorized, then go on to the next");
    press("Mark ayah 2 revise, then go on to the next");
    expect(saved("memorization")).toEqual({ 78: { 1: "memorized", 2: "revise" } });
    expect(screen.getByRole("group", { name: /^Ayah 3:/ })).toBeTruthy();
  });
});

describe("the hafiz", () => {
  it("repeats each ayah, and the range until stopped", async () => {
    await open();
    press(/^Repeat settings/);
    press("More each ayah");
    press("More each ayah");
    fireEvent.click(screen.getByRole("radio", { name: /Until I stop/ }));
    expect(screen.queryByRole("button", { name: "More times" })).toBeNull();
    expect(document.querySelector('[data-tour="repeat"]')!.textContent).toBe("3×·∞");
    fireEvent.click(screen.getByRole("radio", { name: "Set times" }));
    press("More times");
    expect(document.querySelector('[data-tour="repeat"]')!.textContent).toBe("3×·2×");
  });

  it("recites a hidden ayah, shows it to check, and hides them all again", async () => {
    await open();
    press("Memorize");
    expect(screen.getAllByText("Hidden ayah")).toHaveLength(7);
    fireEvent.click(row(2).querySelector(".ayat-arabic")!);
    expect(screen.getAllByText("Hidden ayah")).toHaveLength(6);
    press(/^Hide all/);
    expect(screen.getAllByText("Hidden ayah")).toHaveLength(7);
    press(/^Show all/);
    expect(screen.queryByText("Hidden ayah")).toBeNull();
  });
});

describe("the reviser", () => {
  it("marks what is memorized and what to revise, and finds it the next time", async () => {
    const app = await open();
    press("Memorize");
    press("Ayah 1: mark memorized");
    press("Ayah 2: mark revise");
    app.unmount();
    await open();
    expect(row(1).dataset.status).toBe("memorized");
    expect(row(2).dataset.status).toBe("revise");
    expect(row(3).dataset.status).toBe("new");
    press("Ayah 1: mark memorized");
    expect(row(1).dataset.status).toBe("new");
  });

  it("marks a word read wrong, puts it right, and loses no mistake by accident", async () => {
    await open();
    press("Memorize");
    fireEvent.click(row(2).querySelector(".ayat-arabic")!);
    const word = () => row(2).querySelector('[data-word="1"]')!;
    fireEvent.click(word());
    expect(saved("memorizationMistakes")).toEqual({ 1: { 2: { 1: "word" } } });
    fireEvent.click(word());
    expect(saved("memorizationMistakes")?.[1]?.[2]).toBeUndefined();

    fireEvent.click(word());
    press(/^Ayah 2: mark memorized/);
    expect(saved("memorizationMistakes")?.[1]?.[2]).toBeUndefined();
    press(/^Undo/);
    expect(saved("memorizationMistakes")).toEqual({ 1: { 2: { 1: "word" } } });
  });

  it.each([
    ["the list to the pages", "list", /^Mushaf pages/, ".mushaf-ayah[data-surah='1']"],
    ["the pages to the list", "madani15", /Ayah by ayah/, "[data-ayat='1']"],
  ])("keeps what is shown, and says so, going from %s", async (_, from, to, there) => {
    localStorage.setItem("pageLayout", JSON.stringify(from));
    render(<QuranApp />);
    press("Memorize");
    await waitFor(() => expect(document.querySelector("[data-ayat-list] .ayat-arabic, .mushaf-ayah")).toBeTruthy());
    press("Show all");
    fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
    fireEvent.click(sheet().getByRole("radio", { name: to }));
    press("Done");
    await waitFor(() => expect(document.querySelector(there)).toBeTruthy());
    const concealed = () => document.querySelectorAll(".ayat-concealed, .mushaf-ayah[data-surah='1'][data-state='concealed']").length;
    expect(concealed()).toBe(0);
    press("Hide all");
    expect(concealed()).toBeGreaterThan(0);
    expect(button("Show all")).toBeTruthy();
  });

  it("reaches each word with the arrow keys, right to left", async () => {
    await open();
    press("Memorize");
    fireEvent.click(row(2).querySelector(".ayat-arabic")!);
    const words = screen.getByRole("group", { name: /^Ayah 2\./ });
    words.focus();
    fireEvent.keyDown(words, { key: "ArrowLeft" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(document.activeElement?.getAttribute("data-word")).toBe("1");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement?.getAttribute("data-word")).toBe("0");
  });

  it("finds everything to revise in one list, and opens an ayah hidden, ready to recite", async () => {
    localStorage.setItem("memorization", JSON.stringify({ 1: { 2: "memorized" }, 2: { 255: "revise" }, 112: { 3: "revise" } }));
    localStorage.setItem("memorizationMistakes", JSON.stringify({ 112: { 3: { 0: "word" } } }));
    await open();
    press("Memorize");
    press("To revise in all surahs: 2");
    expect(sheet().getAllByRole("button", { name: /^Revise / })).toHaveLength(2);
    press("With mistakes 1");
    expect(sheet().getAllByRole("button", { name: /^Revise / })).toHaveLength(1);
    await waitFor(() => expect(screen.getByRole("dialog").querySelector('[data-mistake="word"]')).toBeTruthy());
    press("Revise Al-Ikhlas 3, 1 mistake");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(surahField()).toBe("112. Al-Ikhlas");
    expect(document.querySelector<HTMLSelectElement>("#range-from")!.value).toBe("3");
    expect(within(row(3)).getByText("Hidden ayah")).toBeTruthy();
    expect(audio.handlePlay).not.toHaveBeenCalled();
    press(/^Ayah 3: mark memorized/);
    expect(button("To revise in all surahs: 1")).toBeTruthy();
  });

  it("backs up to a file and restores it on another device", async () => {
    let file: File | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    Object.assign(URL, { createObjectURL: (blob: File) => ((file = blob), "blob:backup"), revokeObjectURL: vi.fn() });
    localStorage.setItem("memorization", JSON.stringify({ 1: { 1: "memorized", 2: "revise" } }));
    const openBackup = () => {
      fireEvent.click(screen.getAllByRole("button", { name: /^Text and appearance/ })[0]);
      press("Back up or restore");
    };
    const restoreFrom = (chosen: File) =>
      fireEvent.change(screen.getByLabelText("Backup file"), { target: { files: [chosen] } });

    const app = await open();
    openBackup();
    expect(screen.getByText(/Not backed up yet/)).toBeTruthy();
    press("Back up");
    await screen.findByText(/Saved to your downloads/);
    expect(screen.getByText(/Last backup:/)).toBeTruthy();
    app.unmount();

    localStorage.setItem("memorization", JSON.stringify({ 1: { 1: "revise", 3: "memorized" } }));
    await open();
    press("Memorize");
    openBackup();
    restoreFrom(new File(["a photo"], "photo.jpg"));
    await screen.findByText(/not a Hifz Helper backup/);
    restoreFrom(file!);
    await screen.findByText(/1 ayah is marked differently/);
    expect(saved("memorization")).toEqual({ 1: { 1: "revise", 3: "memorized" } });
    press("Use the backup's");
    expect(screen.getByText("Your backup is restored.")).toBeTruthy();
    expect(saved("memorization")).toEqual({ 1: { 1: "memorized", 2: "revise", 3: "memorized" } });
    expect(row(1).dataset.status).toBe("memorized"); // on the screen behind, without a reload
  });

  it("is reminded to back up once there is much to lose", async () => {
    const marks = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, "revise"]));
    localStorage.setItem("memorization", JSON.stringify({ 2: marks }));
    await open();
    press("Memorize");
    press("To revise in all surahs: 30");
    fireEvent.click(sheet().getByRole("button", { name: "Back up" }));
    expect(screen.getByRole("dialog", { name: "Backup" })).toBeTruthy();
  });

  it("marks the passages of a playlist too", async () => {
    await open();
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    press(/^Juz 30,/);
    fireEvent.click(sheet().getByRole("button", { name: "Play" }));
    press("Memorize");
    const passage = within(document.querySelector<HTMLElement>('[data-passage="36"]')!);
    fireEvent.click(passage.getByRole("button", { name: "Ayah 1: mark revise" }));
    expect(saved("memorization")).toEqual({ 114: { 1: "revise" } });
  });
});

describe("someone repeating a few words", () => {
  const sounds: HTMLAudioElement[] = [];
  beforeEach(() => {
    sounds.length = 0;
    localStorage.setItem("quranScript", '"naskh"');
    vi.mocked(loadAyahSound).mockResolvedValue({ samples: new Float32Array(20_000).fill(0.5), sampleRate: 1000 });
    URL.createObjectURL = vi.fn(() => "blob:clip");
    URL.revokeObjectURL = vi.fn();
    // jsdom plays nothing; it only has to say that it does.
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (this: HTMLAudioElement) {
      if (!sounds.includes(this)) sounds.push(this);
      this.dispatchEvent(new Event("play"));
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLAudioElement) {
      this.dispatchEvent(new Event("pause"));
    });
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  });
  afterEach(() => vi.useRealTimers());

  const number = (n: number) => row(n).querySelector(".ayah-mark")!;
  const word = (ayah: number, n: number) => row(ayah).querySelector(`[data-word="${n}"]`)!;
  const chosen = () => [...document.querySelectorAll("[data-word][data-chosen]")].map((el) => el.getAttribute("data-word"));
  const chooseWords = "Choose words of this ayah to repeat";
  const mode = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("taps an ayah, Words, the first word and the last, and hears them until paused", async () => {
    await open();
    fireEvent.click(number(2));
    press(chooseWords);
    fireEvent.click(word(2, 1));
    expect(chosen()).toEqual(["1", "2", "3"]);
    button("Play words 2 to 4 of ayah 2, on repeat");
    fireEvent.click(word(2, 2));
    press("Play words 2 to 3 of ayah 2, on repeat");
    await waitFor(() => expect(sounds).toHaveLength(1));
    expect(sounds[0].loop).toBe(true);
    expect(audioBorrower()).toBeTruthy();
    press("Pause");
    expect(audio.handlePlay).not.toHaveBeenCalled();
    press("Clear: stop choosing words");
    expect(audioBorrower()).toBeNull();
    expect(document.querySelector("[data-word]")).toBeNull();
    press("Play");
    expect(audio.handlePlay).toHaveBeenCalledOnce();
  });

  it("moves to another ayah with a tap on it", async () => {
    await open();
    fireEvent.click(number(2));
    press(chooseWords);
    fireEvent.click(word(2, 0));
    fireEvent.click(number(3));
    expect(chosen()).toEqual([]);
    expect(word(3, 0)).toBeTruthy();
    expect(row(2).querySelector("[data-word]")).toBeNull();
    button("Play ayah 3, on repeat");
  });

  it("marks no mistake meanwhile in Memorize, and hides the ayah again", async () => {
    await open();
    mode("Memorize");
    const isHidden = (n: number) => row(n).querySelector(".ayat-concealed") !== null;
    fireEvent.click(number(2));
    press(chooseWords);
    expect(isHidden(2)).toBe(false);
    fireEvent.click(word(2, 1));
    fireEvent.click(word(2, 1));
    button("Play word 2 of ayah 2, on repeat");
    expect(saved("mistakes")).toBeFalsy();
    press("Clear: stop choosing words");
    expect(isHidden(2)).toBe(true);
  });

  it("repeats from a word held for its mistake", async () => {
    await open();
    mode("Memorize");
    fireEvent.click(row(2).querySelector(".ayat-arabic")!);
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(document.body); // jsdom has no layout
    Element.prototype.scrollBy = vi.fn();
    vi.useFakeTimers();
    fireEvent.pointerDown(word(2, 2));
    act(() => void vi.advanceTimersByTime(600));
    vi.useRealTimers();
    press("Repeat from here");
    expect(screen.queryByRole("dialog")).toBeNull();
    button("Play words 3 to 4 of ayah 2, on repeat");
  });

  it("gets there from the Repeat sheet, and works on mushaf pages", async () => {
    localStorage.setItem("pageLayout", '"madani15"');
    render(<QuranApp />);
    await waitFor(() => expect(document.querySelector(".mushaf-ayah[data-ayah='1']")).toBeTruthy());
    press(/^Repeat settings/);
    press(/^Repeat words/);
    const at = (n: number) => document.querySelector(`.mushaf-ayah[data-surah="1"][data-ayah="1"] [data-word="${n}"]`)!;
    await waitFor(() => expect(at(1)).toBeTruthy());
    fireEvent.click(at(1));
    fireEvent.click(at(2));
    expect(chosen()).toEqual(["1", "2"]);
    button("Play words 2 to 3 of ayah 1, on repeat");
  });

  it("chooses words in a playlist's passage, and lets go when a passage is played", async () => {
    await open();
    fireEvent.click(screen.getByRole("tab", { name: /^Playlist/ }));
    press(/^Juz 30,/);
    fireEvent.click(sheet().getByRole("button", { name: "Play" }));
    await waitFor(() => expect(row(2)?.querySelector(".ayat-arabic")).toBeTruthy());
    fireEvent.click(row(2));
    press(chooseWords);
    fireEvent.click(word(2, 0));
    expect(chosen().length).toBeGreaterThan(1);
    fireEvent.click(row(3));
    button("Play ayah 3, on repeat");
    fireEvent.click(screen.getAllByRole("button", { name: /^Play passage 2,/ })[0]);
    expect(document.querySelector("[data-choosing]")).toBeNull();
  });

  it("says when the reciter's words are not timed, and still repeats the ayah", async () => {
    localStorage.setItem("surahNumber", "10");
    localStorage.setItem("ayatRange", "[1,1]"); // Alafasy's timings count another number of words here
    render(<QuranApp />);
    await waitFor(() => expect(row(1).querySelector(".ayat-arabic")).toBeTruthy());
    press(chooseWords);
    await screen.findByText(/not timed here/);
    fireEvent.click(word(1, 0));
    expect(chosen()).toEqual([]);
    press("Play ayah 1, on repeat");
    await waitFor(() => expect(sounds).toHaveLength(1));
  });

  it("tries again after the recording could not be had, and stops when the recitation starts", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(loadAyahSound).mockRejectedValueOnce(new Error("offline"));
    const app = await open();
    fireEvent.click(number(2));
    press(chooseWords);
    await screen.findByText(/^Could not load the audio/);
    press("Play ayah 2, on repeat");
    await waitFor(() => expect(sounds).toHaveLength(1));
    audio.isPlaying = true;
    app.rerender(<QuranApp />);
    await waitFor(() => expect(audioBorrower()).toBeNull());
    expect(document.querySelector("[data-word]")).toBeNull();
  });
});
