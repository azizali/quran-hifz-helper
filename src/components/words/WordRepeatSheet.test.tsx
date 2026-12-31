import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QariKey } from "../controls/qari";
import { audioBorrower } from "../hooks/audioBorrower";
import { stubPhoneLayout } from "../../test/phoneLayout";
import { loadAyahSound } from "./ayahSound";
import WordRepeatSheet from "./WordRepeatSheet";

vi.mock("./ayahSound", () => ({ loadAyahSound: vi.fn() }));

const sounds: HTMLAudioElement[] = [];
const takeSound = vi.fn();

beforeEach(() => {
  stubPhoneLayout(); // and the text and timings, read from public/
  sounds.length = 0;
  takeSound.mockClear();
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
afterEach(() => {
  vi.restoreAllMocks();
});

const open = async (surah = 1, ayah = 2) => {
  const sheet = render(
    <WordRepeatSheet
      start={{ surah, ayah }}
      onClose={() => {}}
      qariKey={"mishary" as QariKey}
      script="naskh"
      playbackRate={0.75}
      onTakeSound={takeSound}
    />
  );
  await waitFor(() => expect(document.querySelector('[data-word="0"]')).toBeTruthy());
  await waitFor(() => expect(loadAyahSound).toHaveBeenCalled());
  return sheet;
};
const tap = (word: number) => fireEvent.click(document.querySelector(`[data-word="${word}"]`)!);
const chosen = () => [...document.querySelectorAll("[data-word][data-chosen]")].map((el) => el.getAttribute("data-word"));
const press = async (name: string) => {
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name }).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name }));
};

describe("Repeat words", () => {
  it("loops the words chosen, in the sound's own time, until paused", async () => {
    await open();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Play on repeat" }).disabled).toBe(true);
    tap(3);
    tap(1);
    expect(chosen()).toEqual(["1", "2", "3"]);
    await press("Play on repeat");
    expect(takeSound).toHaveBeenCalledOnce();
    expect(sounds).toHaveLength(1);
    expect(sounds[0].loop).toBe(true);
    expect(sounds[0].playbackRate).toBe(0.75);
    await press("Pause");
    expect(screen.getByRole("button", { name: "Play on repeat" })).toBeTruthy();
  });

  it("gives the lock screen's buttons to the words, and back when closed", async () => {
    const sheet = await open();
    tap(0);
    await press("Play on repeat");
    expect(audioBorrower()).toBeTruthy();
    sheet.unmount();
    expect(audioBorrower()).toBeNull();
  });

  it("goes to the next ayah with nothing chosen", async () => {
    await open();
    tap(0);
    fireEvent.click(screen.getByRole("button", { name: "Next ayah" }));
    expect(screen.getByText("Al-Fatihah, ayah 3")).toBeTruthy();
    expect(chosen()).toEqual([]);
  });

  it("says so where the reciter's words are not timed", async () => {
    await open(10, 1); // Alafasy's timings count another number of words here
    await screen.findByText(/not timed for this ayah/);
    tap(0);
    expect(chosen()).toEqual([]);
  });

  it("offers to try again when the recording can't be had", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(loadAyahSound).mockRejectedValueOnce(new Error("offline"));
    await open();
    await press("Retry");
    expect(await screen.findByRole("button", { name: "Play on repeat" })).toBeTruthy();
  });
});
