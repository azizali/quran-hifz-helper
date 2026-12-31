import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { closeTopSheet } from "../ui/openSheets";
import MistakePanel from "./MistakePanel";
import type { Mistake } from "./mistakes";

const word = "فَزَادَهُمُ";
const onClose = vi.fn();
const onSave = vi.fn<(mistake: Mistake | null) => void>();
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const Panel = ({ first }: { first: Mistake }) => {
  const [mistake, setMistake] = useState<Mistake | null>(first);
  return (
    <MistakePanel
      place={{ surah: 2, ayah: 10, word: 3, text: word }}
      mistake={mistake ?? undefined}
      script="uthmani"
      onChange={(next) => {
        onSave(next);
        setMistake(next);
      }}
      onClose={onClose}
      onRepeat={() => {}}
    />
  );
};
const press = (name: string | RegExp, n = 0) => fireEvent.click(screen.getAllByRole("button", { name })[n]);

describe("MistakePanel", () => {
  it("narrows the word to a letter, then to only its haraka, and widens it again", () => {
    render(<Panel first="word" />);
    press(/^Letter/, 1);
    expect(onSave).toHaveBeenLastCalledWith({ text: word, letters: [1], harakat: [] });
    press("Haraka of زَ");
    expect(onSave).toHaveBeenLastCalledWith({ text: word, letters: [], harakat: [1] });
    press("Whole word");
    expect(onSave).toHaveBeenLastCalledWith("word");
  });

  it("offers no haraka for a letter without one", () => {
    render(<Panel first="word" />);
    expect(screen.getAllByRole("button", { name: /^Letter/ })).toHaveLength(6);
    expect(screen.getAllByRole("button", { name: /^Haraka/ })).toHaveLength(5);
  });

  it("removes the mistake and closes", () => {
    render(<Panel first="word" />);
    press("Remove");
    expect(onSave).toHaveBeenLastCalledWith(null);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes on Escape and on Android's back button", () => {
    render(<Panel first="word" />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(closeTopSheet()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
