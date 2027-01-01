import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "../icons/ControlIcons";
import { closeSheetsOverFirst } from "../ui/openSheets";
import { sheetPrimaryButton } from "../ui/Sheet";
import { holdApp, useDialog } from "../ui/useDialog";
import { around, onScreen, placeCard, shadesAround, type Box } from "./placeTour";
import { TOUR_PARTS } from "./tourSteps";
import type { ShownStep } from "./useTour";

type TourCardProps = {
  step: ShownStep;
  onNext: () => void;
  onBack: () => void;
  onSkipPart: () => void;
  onLeave: () => void;
};

type Places = { lit: Box | null; card: { top: number; left: number } };

const elementsOf = (targets: string[] = []) => targets.flatMap((target) => [...document.querySelectorAll(target)]);

const screenSize = () => ({ width: window.innerWidth, height: window.innerHeight });

const litBox = (targets?: string[]) =>
  onScreen(
    around(
      elementsOf(targets)
        .map((element) => element.getBoundingClientRect())
        .filter(({ width, height }) => width > 0 && height > 0)
    ),
    screenSize()
  );

const quietButton = "min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900";

/** The part's name, and how far each part has got. */
const Progress = ({ part, progress }: Pick<ShownStep, "part" | "progress">) => (
  <div className="mb-2.5 flex min-h-5 items-center gap-3 pr-9">
    <span className="text-sm font-semibold text-primary">
      {part}
      {part && <span className="sr-only">{`, part ${TOUR_PARTS.indexOf(part) + 1} of ${TOUR_PARTS.length}`}</span>}
    </span>
    <span className="flex flex-1 gap-1" aria-hidden="true">
      {progress.map((share, i) => (
        <span key={TOUR_PARTS[i]} className="h-1 flex-1 overflow-hidden rounded-full bg-slate-200">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
        </span>
      ))}
    </span>
  </div>
);

/**
 * One step of the tour: the app is dimmed but for the part it is about, with a
 * card beside it. Where the step asks for a tap, what is lit is the real
 * control, and the tour goes on once it has been used. A tap anywhere else does
 * nothing, so the tour isn't lost by accident.
 */
const TourCard = ({ step, onNext, onBack, onSkipPart, onLeave }: TourCardProps) => {
  const { at, targets, title, text, part, progress, done, inSheet, isFirst, isLast } = step;
  const canTap = Boolean(done || inSheet || step.canTry);
  const cardRef = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Places | null>(null);
  const titleId = useId();
  const textId = useId();
  useDialog(cardRef, { open: true, onClose: onLeave, modal: false });

  // Nothing behind a step that only tells can be used. Before the focus is moved, which it would take away.
  useEffect(() => (canTap ? undefined : holdApp()), [canTap]);

  const enter = useEffectEvent(() => {
    if (!inSheet) {
      closeSheetsOverFirst();
      cardRef.current?.focus({ preventScroll: true });
    }
    // In a sheet, or in the controls of a phone held sideways, it may be out of sight.
    elementsOf(targets)[0]?.scrollIntoView?.({ block: "nearest" });
  });
  useEffect(() => enter(), [at]);

  const place = useEffectEvent(() => {
    const card = cardRef.current;
    if (!card) return;
    const lit = litBox(targets);
    const next = { lit, card: placeCard(lit, { width: card.offsetWidth, height: card.offsetHeight }, screenSize()) };
    setPlaces((last) => (JSON.stringify(last) === JSON.stringify(next) ? last : next));
  });
  const isDone = useEffectEvent(() => done?.() ?? false);
  const isClosed = useEffectEvent(() => Boolean(inSheet) && elementsOf(targets).length === 0);
  const goOn = useEffectEvent(onNext);

  // Looked at on every frame: the light stays on its part while the controls slide in, the
  // text loads or the phone is turned, and what the reader does is seen wherever it is done.
  useEffect(() => {
    let frame = 0;
    const wasDone = isDone(); // already so before the step: then it waits for Next
    const follow = () => {
      if ((!wasDone && isDone()) || isClosed()) return goOn();
      place();
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [at]);

  // Lists in a sheet get room at their foot, so the card never covers their last rows for good.
  useEffect(() => {
    document.documentElement.dataset.touring = "";
    return () => {
      delete document.documentElement.dataset.touring;
    };
  }, []);

  const lit = places?.lit;
  const shades = lit && canTap ? shadesAround(lit) : [{ inset: 0 }];
  return createPortal(
    <div className="tour-layer">
      <div
        className={lit ? "tour-light" : "absolute inset-0 bg-slate-900/60"}
        style={lit ? { top: lit.top, left: lit.left, width: lit.width, height: lit.height } : undefined}
        aria-hidden="true"
      />
      {shades.map((shade, i) => (
        <div key={i} className="pointer-events-auto absolute" style={shade} aria-hidden="true" />
      ))}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal={!canTap}
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
        className="tour-card pointer-events-auto rounded-2xl border border-slate-200 bg-surface p-4 shadow-xl outline-hidden"
        style={places?.card ?? { opacity: 0 }} // not visibility, which would keep the focus out
      >
        {part && <Progress part={part} progress={progress} />}
        {part && (
          <button
            type="button"
            onClick={onLeave}
            aria-label="Leave the tour"
            title="Leave the tour"
            className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-lg text-slate-500 hover:text-slate-900"
          >
            <CloseIcon width={16} height={16} />
          </button>
        )}
        <div aria-live="polite">
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            {title}
          </h2>
          <p id={textId} className="mt-1 text-[15px] leading-6 text-slate-600">
            {text}
          </p>
        </div>
        <div className="mt-3 flex items-center gap-1">
          {!isLast && (
            <button type="button" onClick={isFirst ? onLeave : onSkipPart} className={`${quietButton} -ml-3`}>
              {isFirst ? "Not now" : "Skip part"}
            </button>
          )}
          <span className="flex-1" />
          {!isFirst && (
            <button type="button" onClick={onBack} className={quietButton}>
              Back
            </button>
          )}
          {/* Quiet where a tap on the app itself is the way on. */}
          <button type="button" onClick={onNext} className={done ? `${quietButton} !text-primary` : sheetPrimaryButton}>
            {isFirst ? "Let’s start" : isLast ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TourCard;
