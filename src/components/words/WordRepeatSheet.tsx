import { Fragment, useState } from "react";
import { surahs } from "../../_main/config";
import type { QariKey } from "../controls/qari";
import { useSurahText, useWordTimings } from "../hooks/useSurahText";
import { ChevronLeftIcon } from "../icons/ControlIcons";
import { wordsOfAyah } from "../memorize/letters";
import { moveBetweenWords, wordAt } from "../memorize/memorizeTaps";
import type { QuranScript } from "../quranText";
import { Sheet, SheetBody, SheetFooter, SheetHeader, sheetPrimaryButton } from "../ui/Sheet";
import { getTracksToPlay } from "../utils";
import { usePhrasePlayer } from "./usePhrasePlayer";
import { spanOfPhrase, tapWord, type Phrase } from "./wordTimings";

export type WordRepeatPlace = { surah: number; ayah: number };

type WordRepeatSheetProps = {
  /** The ayah it opens on. */
  start: WordRepeatPlace;
  onClose: () => void;
  qariKey: QariKey;
  script: QuranScript;
  playbackRate: number;
  /** Quiets the recitation before the words play. */
  onTakeSound: () => void;
};

const describeWords = ({ from, to }: Phrase) => (from === to ? `Word ${from + 1}` : `Words ${from + 1} to ${to + 1}`);

const stepButton =
  "grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-700 hover:border-slate-400 disabled:border-slate-200 disabled:text-slate-300";

/**
 * Part of an ayah on repeat, for a phrase that won't stick: tap its first word
 * and its last, then Play. It plays until paused or until the sheet is closed.
 */
export const WordRepeatSheet = ({ start, onClose, qariKey, script, playbackRate, onTakeSound }: WordRepeatSheetProps) => {
  const [ayah, setAyah] = useState(start.ayah);
  const [phrase, setPhrase] = useState<Phrase | null>(null);
  const surah = surahs[start.surah - 1];
  const text = useSurahText(start.surah, script)?.[ayah - 1];
  const timings = useWordTimings(start.surah, qariKey);
  const words = text ? wordsOfAyah(text) : [];
  const [{ trackUrl }] = getTracksToPlay([ayah, ayah], start.surah, qariKey);
  const player = usePhrasePlayer({ trackUrl, rate: playbackRate, onTakeSound });

  const timed = Boolean(timings) && words.length > 0;
  const unavailable = timed && !spanOfPhrase(timings?.[ayah - 1], words.length, { from: 0, to: 0 });
  const span = phrase && spanOfPhrase(timings?.[ayah - 1], words.length, phrase);

  const goTo = (next: number) => {
    player.pause();
    setPhrase(null);
    setAyah(next);
  };
  const choose = (target: EventTarget) => {
    const word = wordAt(target);
    if (word === undefined || unavailable) return;
    player.pause();
    setPhrase(tapWord(phrase, word));
  };
  const oneWord = phrase && phrase.from === phrase.to;
  const hint = unavailable
    ? "This reciter's words are not timed for this ayah. Try another reciter or ayah."
    : !phrase
      ? "Tap the first word to repeat, then the last."
      : oneWord
        ? `${describeWords(phrase)}. Tap another to end there, or play it alone.`
        : `${describeWords(phrase)}. Tap a word to start again.`;

  return (
    <Sheet open onClose={onClose}>
      <SheetHeader title="Repeat words" />
      <SheetBody>
        <div className="flex items-center justify-between gap-3">
          <button type="button" className={stepButton} aria-label="Previous ayah" disabled={ayah <= 1} onClick={() => goTo(ayah - 1)}>
            <ChevronLeftIcon />
          </button>
          <span className="text-center text-sm font-semibold text-slate-900" aria-live="polite">
            {surah.name}, ayah {ayah}
          </span>
          <button
            type="button"
            className={`${stepButton} [&>svg]:rotate-180`}
            aria-label="Next ayah"
            disabled={ayah >= surah.numberOfAyats}
            onClick={() => goTo(ayah + 1)}
          >
            <ChevronLeftIcon />
          </button>
        </div>

        <p
          className="ayat-arabic repeat-words mt-3 text-slate-900"
          data-script={script}
          lang="ar"
          role="group"
          aria-label={`The words of ayah ${ayah}. Left and right arrows move between them.`}
          onClick={(e) => choose(e.target)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              choose(e.target);
            } else moveBetweenWords(e);
          }}
        >
          {words.map((word, i) => {
            const chosen = Boolean(phrase && i >= phrase.from && i <= phrase.to);
            return (
              <Fragment key={i}>
                {/* The space between two chosen words is coloured with them. */}
                {i > 0 && <span data-chosen={(chosen && i > phrase!.from) || undefined}> </span>}
                <span data-word={i} data-chosen={chosen || undefined} role="button" aria-pressed={chosen} tabIndex={i === (phrase?.from ?? 0) ? 0 : -1}>
                  {word.text}
                </span>
              </Fragment>
            );
          })}
        </p>
        <p className="mt-3 text-sm text-slate-600" role="status">
          {hint}
        </p>
      </SheetBody>
      <SheetFooter>
        {player.status === "failed" ? (
          <div className="flex items-center justify-between gap-3 text-sm text-red-700">
            <span>Could not load this ayah's audio.</span>
            <button type="button" onClick={player.retry} className="min-h-11 px-2 font-semibold underline">
              Retry
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={`${sheetPrimaryButton} w-full`}
            disabled={!span || player.status === "loading"}
            onClick={() =>
              player.isPlaying
                ? player.pause()
                : span && phrase && player.play(span, `${surah.name} ${ayah}, ${describeWords(phrase).toLowerCase()}`, surah.name)
            }
          >
            {player.isPlaying ? "Pause" : span && player.status === "loading" ? "Loading…" : "Play on repeat"}
          </button>
        )}
        <p className="mt-2 text-center text-xs text-slate-500">Plays until you pause it or close this.</p>
        <p className="mt-1 text-center text-[11px] text-slate-500">
          Word timings:{" "}
          <a className="underline" href="https://huggingface.co/datasets/quranlab/quran-audio" target="_blank" rel="noopener noreferrer">
            QuranLab
          </a>{" "}
          and{" "}
          <a className="underline" href="https://github.com/cpfair/quran-align" target="_blank" rel="noopener noreferrer">
            quran-align
          </a>
          , CC BY 4.0, adapted
        </p>
      </SheetFooter>
    </Sheet>
  );
};

export default WordRepeatSheet;
