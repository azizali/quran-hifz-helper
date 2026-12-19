import { useLocalStorage } from "usehooks-ts";

/** The pinned items first, then the rest, each group in the order given. */
export const pinnedFirst = <T>(items: readonly T[], isPinned: (item: T) => boolean): T[] => [
  ...items.filter(isPinned),
  ...items.filter((item) => !isPinned(item)),
];

/** Pins the item, or unpins one that is pinned. */
export const togglePinned = <Id>(pinned: readonly Id[], id: Id): Id[] =>
  pinned.includes(id) ? pinned.filter((other) => other !== id) : [...pinned, id];

/** The ids pinned in one list, saved on this device under `storageKey`. */
export const usePins = <Id>(storageKey: string) => {
  const [stored, setStored] = useLocalStorage<Id[]>(storageKey, []);
  // Saved by an older or other build, it may not be a list.
  const pinned = Array.isArray(stored) ? stored : [];
  return { pinned, togglePin: (id: Id) => setStored(togglePinned(pinned, id)) };
};

/** Row colours of a list with pins: the one in use is strongest, pinned ones are tinted. */
export const pinnedRowTint = ({ selected, pinned }: { selected: boolean; pinned: boolean }) =>
  selected ? "bg-indigo-100" : pinned ? "bg-indigo-50 hover:bg-indigo-100" : "hover:bg-slate-50";

/** The line under a row; firmer under the last pinned one, to set the group apart. */
export const pinnedRowBorder = ({ pinned, nextPinned }: { pinned: boolean; nextPinned: boolean }) =>
  !pinned ? "border-slate-100" : nextPinned ? "border-indigo-100" : "border-indigo-200";
