import { useState } from "react";
import { surahs } from "../../_main/config";
import { useBackup } from "../backup/useBackup";
import { useSurahText } from "../hooks/useSurahText";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import type { QuranScript } from "../quranText";
import { RowList, RowListEmpty, rowListBody } from "../ui/RowList";
import { Sheet, SheetBody, SheetHeader, sheetSecondaryButton } from "../ui/Sheet";
import { wordsOfAyah } from "./letters";
import MarkedWord from "./MarkedWord";
import { countMistakes, mistakesLabel } from "./mistakes";
import { countToRevise, onlyWithMistakes, type AyahToRevise, type SurahToRevise } from "./toRevise";

/** Up to this many ayat, every surah starts open; past it only their names show. */
const MOST_SHOWN_AT_ONCE = 60;
/** Enough of an ayah to know it by. */
const OPENING_WORDS = 5;

const ayahsLabel = (count: number) => `${count} ${count === 1 ? "ayah" : "ayahs"}`;

type RowProps = { item: AyahToRevise; words: string[] | undefined; script: QuranScript };

/** How the ayah begins, and under it the words that went wrong, marked as on the page. */
const ReviseRow = ({ item, words, script }: RowProps) => {
  const wrong = Object.entries(item.mistakes ?? {}).flatMap(([place, mistake]) => {
    const text = words?.[Number(place)];
    return text ? [{ place, text, mistake }] : [];
  });
  return (
    <span className="min-w-0 flex-1 pr-2">
      <span className="ayat-arabic block truncate text-slate-900" data-script={script} lang="ar" dir="rtl">
        {words ? words.slice(0, OPENING_WORDS).join(" ") + (words.length > OPENING_WORDS ? " …" : "") : "…"}
      </span>
      {item.mistakes && (
        <span className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-xs font-medium text-mistake-600">{mistakesLabel(countMistakes(item.mistakes))}</span>
          <span className="ayat-arabic flex flex-wrap gap-x-3 text-slate-900" data-script={script} lang="ar" dir="rtl">
            {wrong.map(({ place, text, mistake }) => (
              <MarkedWord key={place} text={text} mistake={mistake} />
            ))}
          </span>
        </span>
      )}
    </span>
  );
};

type AyatProps = { group: SurahToRevise; script: QuranScript; onOpen: (surah: number, ayah: number) => void };

/** Loads the surah's text, so it is drawn only for a surah that is open. */
const SurahAyat = ({ group: { surah, ayat }, script, onOpen }: AyatProps) => {
  const text = useSurahText(surah, script);
  const { name } = surahs[surah - 1];
  return (
    <RowList
      ariaLabel={`${name}, to revise`}
      items={ayat}
      getKey={({ ayah }) => String(ayah)}
      getLead={({ ayah }) => ayah}
      getLabel={({ ayah, mistakes }) =>
        `${name} ${ayah}${mistakes ? `, ${mistakesLabel(countMistakes(mistakes))}` : ""}`
      }
      selectVerb="Revise"
      onSelect={({ ayah }) => onOpen(surah, ayah)}
      renderItem={(item) => {
        const ayah = text?.[item.ayah - 1];
        return <ReviseRow item={item} words={ayah ? wordsOfAyah(ayah).map((word) => word.text) : undefined} script={script} />;
      }}
    />
  );
};

const SurahGroup = ({ startsOpen, ...props }: AyatProps & { startsOpen: boolean }) => {
  const [open, setOpen] = useState(startsOpen);
  const { surah, ayat } = props.group;
  return (
    <section>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-bold text-slate-900"
        >
          <span className="min-w-0 flex-1 truncate">
            {surah}. {surahs[surah - 1].name}
          </span>
          <span className="shrink-0 text-xs font-medium tabular-nums text-slate-500">{ayahsLabel(ayat.length)}</span>
          <ChevronDownIcon className={`shrink-0 text-slate-400 ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      {open && <SurahAyat {...props} />}
    </section>
  );
};

type ContentProps = {
  list: SurahToRevise[];
  script: QuranScript;
  markedAyat: number;
  onOpenAyah: (surah: number, ayah: number) => void;
  onOpenBackup: () => void;
};

const ReviseContent = ({ list, script, markedAyat, onOpenAyah, onOpenBackup }: ContentProps) => {
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const backup = useBackup();
  const withMistakes = onlyWithMistakes(list);
  const counts = { all: countToRevise(list), mistakes: countToRevise(withMistakes) };
  const shown = mistakesOnly ? withMistakes : list;

  return (
    <>
      {backup.isDue(markedAyat) && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-indigo-50 px-3 py-2">
          <span className="text-sm text-slate-700">
            {backup.lastBackup === null ? "Your marks are only on this device." : "You have many new marks since your last backup."}
          </span>
          <button type="button" onClick={onOpenBackup} className={`${sheetSecondaryButton} shrink-0 text-sm`}>
            Back up
          </button>
        </div>
      )}
      {counts.all === 0 && (
        <RowListEmpty>
          Nothing to revise. In Memorize, mark an ayah Revise or tap a word you got wrong, and it is listed here.
        </RowListEmpty>
      )}
      {/* A choice only when it would change the list. */}
      {counts.mistakes > 0 && counts.mistakes < counts.all && (
        <div className="mb-2 flex gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Show">
          {[false, true].map((only) => (
            <button
              key={String(only)}
              type="button"
              aria-pressed={mistakesOnly === only}
              onClick={() => setMistakesOnly(only)}
              className={`min-h-10 flex-1 rounded-md px-3 text-sm font-semibold tabular-nums ${
                mistakesOnly === only ? "bg-surface text-primary shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {only ? `With mistakes ${counts.mistakes}` : `All ${counts.all}`}
            </button>
          ))}
        </div>
      )}
      {shown.map((group) => (
        <SurahGroup
          key={group.surah}
          group={group}
          script={script}
          onOpen={onOpenAyah}
          startsOpen={counts.all <= MOST_SHOWN_AT_ONCE}
        />
      ))}
    </>
  );
};

type ReviseSheetProps = ContentProps & { open: boolean; onClose: () => void };

/** Everything left to work on, in every surah: tap an ayah to recite it from memory. */
export const ReviseSheet = ({ open, onClose, ...content }: ReviseSheetProps) => (
  <Sheet open={open} onClose={onClose} size="tall">
    <SheetHeader title="To revise" />
    <SheetBody className={rowListBody}>
      <ReviseContent {...content} />
    </SheetBody>
  </Sheet>
);

export default ReviseSheet;
