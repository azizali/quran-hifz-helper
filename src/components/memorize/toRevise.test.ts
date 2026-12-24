import { expect, it } from "vitest";
import { countToRevise, listToRevise, onlyWithMistakes } from "./toRevise";

const statuses = { 10: { 3: "revise" }, 2: { 20: "revise", 8: "revise", 9: "memorized" }, 3: { 1: "memorized" } } as const;
const mistakes = { 2: { 8: { 1: "word" } }, 5: { 4: { 0: "word" } } } as const;

it("lists what is marked Revise and every mistake, in the order of the mushaf", () => {
  const list = listToRevise(statuses, mistakes);
  expect(list.map(({ surah, ayat }) => [surah, ayat.map(({ ayah }) => ayah)])).toEqual([
    [2, [8, 20]],
    [5, [4]], // a mistake whose ayah was put back to new
    [10, [3]],
  ]);
  expect(countToRevise(list)).toBe(4);
});

it("narrows to the ayat with mistakes", () => {
  const list = onlyWithMistakes(listToRevise(statuses, mistakes));
  expect(list).toEqual([
    { surah: 2, ayat: [{ ayah: 8, mistakes: { 1: "word" } }] },
    { surah: 5, ayat: [{ ayah: 4, mistakes: { 0: "word" } }] },
  ]);
});
