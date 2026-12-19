import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { arabicName, searchSurahs } from "../../_main/surahSearch";
import { CloseIcon, SearchIcon } from "../icons/ControlIcons";
import PinButton from "../ui/PinButton";
import { pinnedFirst, pinnedRowBorder, pinnedRowTint, usePins } from "../ui/pins";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";

type SurahPickerSheetProps = {
  open: boolean;
  onClose: () => void;
  surahNumber: number;
  onPick: (surahNumber: number) => void;
};

/** A keyboard is at hand on a desktop; on a phone it would cover half the list, so wait for a tap. */
const typesFirst = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;

/**
 * All 114 surahs with a search box on top. Typing narrows the list by number,
 * name in any common spelling, other names (Lahab, Dahr, Tabarak), the Arabic
 * name or the English meaning. See _main/surahSearch.ts. Pinned surahs stay on
 * top, in surah order; a search lists its best match first, pinned or not.
 */
export const SurahPickerSheet = ({ open, onClose, surahNumber, onPick }: SurahPickerSheetProps) => (
  <Sheet open={open} onClose={onClose} size="tall">
    {/* Remounts on each open: an empty search, scrolled to the pins or the surah in use. */}
    {open && <SurahPicker surahNumber={surahNumber} onPick={onPick} />}
  </Sheet>
);

const SurahPicker = ({ surahNumber, onPick }: Pick<SurahPickerSheetProps, "surahNumber" | "onPick">) => {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const { pinned, togglePin } = usePins<number>("pinnedSurahs");
  const found = useMemo(() => searchSurahs(query), [query]);
  const matches = searching ? found : pinnedFirst(found, ({ surah }) => pinned.includes(surah.number));
  // The row Enter picks: the first match while typing, moved with the arrow keys.
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // A new search starts the cursor at its first match.
  const search = (next: string) => {
    setQuery(next);
    setCursor(0);
  };

  // Opens on the pinned surahs, or with none on the surah in use rather than Al-Fatihah.
  const hasPins = useEffectEvent(() => pinned.length > 0);
  useEffect(() => {
    if (hasPins()) return;
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
  }, []);

  useEffect(() => {
    if (!searching) return;
    listRef.current?.querySelector('[data-cursor="true"]')?.scrollIntoView({ block: "nearest" });
  }, [cursor, searching]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setCursor((c) => Math.min(matches.length - 1, Math.max(0, c + step)));
    } else if (e.key === "Enter" && searching && matches[cursor]) {
      e.preventDefault();
      onPick(matches[cursor].surah.number);
    }
  };

  return (
    <>
      <SheetHeader title="Choose a surah" />
      <div className="shrink-0 border-b border-slate-100 px-4 py-2">
        <label className="relative flex items-center">
          <span className="sr-only">Search surahs by name or number</span>
          <SearchIcon className="pointer-events-none absolute left-3 text-slate-400" />
          <input
            ref={inputRef}
            type="search"
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-autofocus={typesFirst() ? "" : undefined}
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Name or number: yaseen, kahf, 36"
            role="combobox"
            aria-expanded="true"
            aria-controls="surah-results"
            aria-autocomplete="list"
            className="surah-search h-11 w-full rounded-lg border border-slate-300 bg-surface pl-10 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-indigo-200"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                search("");
                inputRef.current?.focus();
              }}
              aria-label="Clear the search"
              className="absolute right-0 grid h-11 w-11 place-items-center text-slate-500 hover:text-primary"
            >
              <CloseIcon width={16} height={16} />
            </button>
          )}
        </label>
      </div>
      <SheetBody className="!px-0 !pb-2 !pt-0">
        <p className="sr-only" aria-live="polite">
          {searching ? `${matches.length} ${matches.length === 1 ? "surah" : "surahs"} found` : ""}
        </p>
        {matches.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-600">
            No surah matches “{query.trim()}”. Try another spelling, another name it goes by, or its number (1 to
            114).
          </p>
        ) : (
          <ul ref={listRef} id="surah-results" role="listbox" aria-label="Surahs">
            {matches.map(({ surah, matchedName }, index) => {
              const current = surah.number === surahNumber;
              const atCursor = searching && index === cursor;
              const isPinned = pinned.includes(surah.number);
              const nextPinned = pinned.includes(matches[index + 1]?.surah.number);
              return (
                <li
                  key={surah.number}
                  role="presentation"
                  className={`flex items-center border-b pr-1 last:border-b-0 ${
                    atCursor && !current ? "bg-slate-100" : pinnedRowTint({ selected: current, pinned: isPinned })
                  } ${pinnedRowBorder({ pinned: isPinned, nextPinned })}`}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={current}
                    aria-current={current ? "true" : undefined}
                    data-cursor={atCursor || undefined}
                    onClick={() => onPick(surah.number)}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-1 text-left"
                  >
                    <span
                      className={`w-8 shrink-0 text-right text-sm tabular-nums ${
                        current ? "font-bold text-primary" : "text-slate-500"
                      }`}
                    >
                      {surah.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-base font-semibold ${current ? "text-primary" : "text-slate-900"}`}>
                        {surah.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {matchedName ? (
                          <>
                            Also called <b className="font-semibold text-slate-700">{matchedName}</b>
                          </>
                        ) : (
                          <>
                            {surah.nameEnglish} · {surah.numberOfAyats} ayahs
                          </>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-lg text-slate-700" lang="ar" dir="rtl" style={{ fontFamily: '"Amiri", "Geeza Pro", serif' }}>
                      {arabicName(surah.number)}
                    </span>
                  </button>
                  <PinButton name={surah.name} pinned={isPinned} onToggle={() => togglePin(surah.number)} />
                </li>
              );
            })}
          </ul>
        )}
      </SheetBody>
    </>
  );
};

export default SurahPickerSheet;
