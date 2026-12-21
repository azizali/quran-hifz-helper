import { describe, expect, it } from "vitest";
import { surahs } from "../../_main/config";
import { hasRevealed, withSurahRevealed } from "./revealedAyahs";

const AL_KAWTHAR = surahs[107];

describe("the ayat shown in Memorize mode", () => {
  it("counts only the surah asked about, and only ayat still shown", () => {
    expect(hasRevealed({ "1:3": true }, 1)).toBe(true);
    expect(hasRevealed({ "1:3": true }, 11)).toBe(false);
    expect(hasRevealed({ "11:3": true }, 1)).toBe(false);
    expect(hasRevealed({ "1:3": false }, 1)).toBe(false);
  });

  it("shows and hides one surah, and leaves its neighbours on the page as they were", () => {
    const shown = withSurahRevealed({ "107:7": true }, AL_KAWTHAR, true);
    expect(shown).toEqual({ "107:7": true, "108:1": true, "108:2": true, "108:3": true });
    const hidden = withSurahRevealed(shown, AL_KAWTHAR, false);
    expect(hasRevealed(hidden, 108)).toBe(false);
    expect(hasRevealed(hidden, 107)).toBe(true);
  });
});
