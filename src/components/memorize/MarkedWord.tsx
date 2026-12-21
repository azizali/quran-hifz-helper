import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { measureHarakaFit, type HarakaFit } from "./harakaFit";
import { splitWord } from "./letters";
import { mistakeIn, type Mistake } from "./mistakes";

type MarkedLetters = Exclude<Mistake, "word">;

/** Neighbouring parts of one colour in one run, so a word is split as little as possible. */
const runsOf = (parts: { text: string; wrong: boolean }[]) =>
  parts.reduce<{ text: string; wrong: boolean }[]>((runs, part) => {
    const last = runs.at(-1);
    if (last && last.wrong === part.wrong) last.text += part.text;
    else runs.push({ ...part });
    return runs;
  }, []);

/** A word with some of its letters or harakat in red, drawn as exactly as the script allows (see harakaFit). */
const WordWithLetters = ({ text, mistake, selected }: { text: string; mistake: MarkedLetters; selected: boolean }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const parts = useMemo(() => splitWord(text), [text]);
  // Letters are counted without the gaps between them; parts are not.
  const places = useMemo(() => parts.flatMap((part, i) => (part.isLetter ? [i] : [])), [parts]);
  const letters = mistake.letters.map((n) => places[n]);
  const harakat = mistake.harakat.map((n) => places[n]);
  const marked = harakat.join();
  const [fit, setFit] = useState<HarakaFit | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !document.fonts?.load) return;
    let cancelled = false;
    const measure = () => {
      if (!cancelled) setFit(measureHarakaFit(element, parts, marked ? marked.split(",").map(Number) : []));
    };
    const { fontFamily, fontSize } = getComputedStyle(element);
    document.fonts.load(`${fontSize} ${fontFamily}`, text).then(measure, measure);
    return () => {
      cancelled = true;
    };
  }, [parts, marked, text]);

  return (
    <span
      ref={ref}
      className="marked-word"
      data-mistake={fit?.whole ? "word" : "letters"}
      data-word-selected={selected || undefined}
    >
      {runsOf(parts.map((part, i) => ({ text: part.text, wrong: letters.includes(i) || harakat.includes(i) }))).map(
        (run, i) => (run.wrong ? <b key={i}>{run.text}</b> : <span key={i}>{run.text}</span>)
      )}
      {!fit?.whole &&
        harakat.map((i) => {
          const shift = fit?.shifts[i];
          if (shift === undefined || shift === null) return null;
          return (
            <span key={i} className="marked-word-ink" aria-hidden="true" style={{ transform: `translateX(${shift}em)` }}>
              <i>{parts.slice(0, i).map((p) => p.text).join("")}</i>
              <span>{parts[i].bare}</span>
              <i>{parts.slice(i + 1).map((p) => p.text).join("")}</i>
            </span>
          );
        })}
    </span>
  );
};

type MarkedWordProps = {
  /** The word as the script on screen writes it. */
  text: string;
  mistake?: Mistake;
  /** Open in the mistake panel. */
  selected?: boolean;
};

/** A word of an ayah with its mistake in red: all of it, a letter, or only a haraka. */
export const MarkedWord = ({ text, mistake, selected = false }: MarkedWordProps) => {
  const shown = mistake && mistakeIn(text, mistake);
  if (shown && shown !== "word") return <WordWithLetters text={text} mistake={shown} selected={selected} />;
  return (
    <span className="marked-word" data-mistake={shown} data-word-selected={selected || undefined}>
      {text}
    </span>
  );
};

export default MarkedWord;
