import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sheetPrimaryButton } from "../ui/Sheet";
import { useDialog } from "../ui/useDialog";
import { around, placeCard, type Box } from "./placeTour";
import type { ShownStep } from "./useTour";

type TourCardProps = { step: ShownStep; onNext: () => void; onBack: () => void; onSkip: () => void };

type Places = { lit: Box | null; card: { top: number; left: number } };

const litBox = (targets: string[] = []) =>
  around(
    targets
      .flatMap((target) => [...document.querySelectorAll(target)])
      .map((element) => element.getBoundingClientRect())
      .filter(({ width, height }) => width > 0 && height > 0)
  );

const quietButton = "min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900";

/**
 * One step of the tour: the app is dimmed but for the part it is about, with a
 * card beside it. A tap outside does nothing, so the tour isn't lost by accident.
 */
const TourCard = ({ step, onNext, onBack, onSkip }: TourCardProps) => {
  const { targets, title, text, number, count, isFirst, isLast } = step;
  const cardRef = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<Places | null>(null);
  const titleId = useId();
  const textId = useId();
  useDialog(cardRef, { open: true, onClose: onSkip, modal: true });

  // The light stays on its part while the controls slide in, the text loads or the phone is turned.
  useEffect(() => {
    let frame = 0;
    let last = "";
    const follow = () => {
      const card = cardRef.current;
      if (card) {
        const lit = litBox(targets);
        const screen = { width: window.innerWidth, height: window.innerHeight };
        const next = { lit, card: placeCard(lit, { width: card.offsetWidth, height: card.offsetHeight }, screen) };
        const key = JSON.stringify(next);
        if (key !== last) setPlaces(next);
        last = key;
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [targets]);

  const lit = places?.lit;
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        className={lit ? "tour-light" : "absolute inset-0 bg-slate-900/60"}
        style={lit ? { top: lit.top, left: lit.left, width: lit.width, height: lit.height } : undefined}
        aria-hidden="true"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
        className="tour-card rounded-2xl border border-slate-200 bg-surface p-4 shadow-xl outline-hidden"
        style={places?.card ?? { opacity: 0 }} // not visibility, which would keep the focus out
      >
        <div aria-live="polite">
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            {title}
          </h2>
          <p id={textId} className="mt-1 text-[15px] leading-6 text-slate-600">
            {text}
          </p>
        </div>
        <div className="mt-4 flex items-center gap-1">
          {isFirst ? (
            <button type="button" onClick={onSkip} className={`${quietButton} -ml-3`}>
              Skip
            </button>
          ) : (
            <>
              <span className="text-sm tabular-nums text-slate-500" aria-label={`Step ${number} of ${count}`}>
                {number}/{count}
              </span>
              {!isLast && (
                <button type="button" onClick={onSkip} className={`${quietButton} ml-1`}>
                  Skip
                </button>
              )}
            </>
          )}
          <span className="flex-1" />
          {!isFirst && (
            <button type="button" onClick={onBack} className={quietButton}>
              Back
            </button>
          )}
          <button type="button" onClick={onNext} className={sheetPrimaryButton}>
            {isFirst ? "Show me around" : isLast ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TourCard;
