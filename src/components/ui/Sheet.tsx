import { createContext, useContext, useEffect, useId, useRef, type ReactNode, useEffectEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon } from "../icons/ControlIcons";
import { isTopSheet, pushSheet } from "./openSheets";
import { useSheetDrag } from "./useSheetDrag";

/**
 * The one pop-up pattern in the app: a sheet that rises from the bottom, over a
 * dimmed screen. Every sheet has the same parts in the same places:
 *
 *   ─── handle ───
 *   [Back/Cancel]  Title                [Done/Save]
 *   scrolling body
 *   [optional footer, pinned]
 *
 * Drag the handle down, tap the dimmed screen, press Escape or tap Done to
 * close. "tall" sheets (lists
 * you browse) keep one height while their content changes; "auto" sheets fit
 * their content. A sheet can open another over it; closing one shows the one
 * below as it was.
 */

type SheetContextValue = { titleId: string; onClose: () => void };
const SheetContext = createContext<SheetContextValue | null>(null);
const useSheet = () => {
  const value = useContext(SheetContext);
  if (!value) throw new Error("Sheet parts must be inside a <Sheet>");
  return value;
};

type SheetProps = {
  open: boolean;
  onClose: () => void;
  size?: "auto" | "tall";
  /** alertdialog for a question that needs an answer (no Done). */
  role?: "dialog" | "alertdialog";
  children: ReactNode;
};

export const Sheet = ({ open, onClose, size = "auto", role = "dialog", children }: SheetProps) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // The latest onClose, for the key listener set up once per opening.
  const close = useEffectEvent(onClose);
  const handleDrag = useSheetDrag(panelRef, onClose);

  // Focus moves into the sheet and comes back to the button that opened it.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const autofocus = panel?.querySelector<HTMLElement>("[autofocus], [data-autofocus]");
    (autofocus ?? panel)?.focus({ preventScroll: true });
    const closeThis = () => close();
    const removeSheet = pushSheet(closeThis);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopSheet(closeThis)) {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      removeSheet();
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  // On the body, so a sheet opened from inside another covers the screen too.
  return createPortal(
    <SheetContext.Provider value={{ titleId, onClose }}>
      <div className="fixed inset-0 z-50 flex items-end justify-center">
        <div className="absolute inset-0 bg-slate-900/40 animate-fade-in" aria-hidden="true" onClick={onClose} />
        <div
          ref={panelRef}
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-size={size}
          className="sheet-panel relative flex w-full max-w-md flex-col rounded-t-2xl bg-surface shadow-xl outline-hidden animate-slide-in-up"
        >
          {/* The whole strip takes the drag, not only the thin bar. Done closes for keyboards. */}
          <div className="shrink-0 cursor-grab touch-none pb-2.5 pt-2.5 active:cursor-grabbing" aria-hidden="true" {...handleDrag}>
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-300" />
          </div>
          {children}
        </div>
      </div>
    </SheetContext.Provider>,
    document.body
  );
};

const headerButton =
  "flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold hover:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-transparent";

type SheetButtonProps = {
  onClick: () => void;
  children: ReactNode;
  /** The sheet's main action (Done, Save): bold and in the brand colour. */
  primary?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
};

/** A text button for a sheet's header. */
export const SheetHeaderButton = ({ onClick, children, primary, disabled, ariaLabel }: SheetButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={ariaLabel}
    className={`${headerButton} ${primary ? "font-bold text-primary hover:bg-indigo-50" : "text-slate-600"}`}
  >
    {children}
  </button>
);

/** "‹ Playlists": back to the previous view inside the same sheet. */
export const SheetBackButton = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <SheetHeaderButton onClick={onClick}>
    <ChevronLeftIcon />
    {label}
  </SheetHeaderButton>
);

/** Done: closes the sheet. The default right-hand button of every header. */
export const SheetDoneButton = () => {
  const { onClose } = useSheet();
  return (
    <SheetHeaderButton onClick={onClose} primary>
      Done
    </SheetHeaderButton>
  );
};

type SheetHeaderProps = {
  title: ReactNode;
  /** Left of the title: a Back or Cancel button. */
  leading?: ReactNode;
  /** Right of the title. Defaults to Done; null for none. */
  trailing?: ReactNode | null;
};

export const SheetHeader = ({ title, leading, trailing }: SheetHeaderProps) => {
  const { titleId } = useSheet();
  return (
    <div className="flex min-h-12 shrink-0 items-center gap-1 border-b border-slate-100 px-2 pb-1">
      {leading}
      <h2 id={titleId} className={`min-w-0 flex-1 truncate text-base font-bold text-slate-900 ${leading ? "text-center" : "px-3"}`}>
        {title}
      </h2>
      {trailing === undefined ? <SheetDoneButton /> : trailing}
    </div>
  );
};

/** The sheet's content. Only this part scrolls. */
export const SheetBody = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-4 ${className}`}>{children}</div>
);

/** Pinned under the body, for a sheet's main buttons. */
export const SheetFooter = ({ children }: { children: ReactNode }) => (
  <div className="shrink-0 border-t border-slate-100 px-5 py-3">{children}</div>
);

/** A small uppercase heading over a group of rows or settings. */
export const SheetSectionLabel = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h3 className={`mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 ${className}`}>{children}</h3>
);

/** Shared button looks for sheet bodies. */
export const sheetPrimaryButton =
  "flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-on-primary hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400";
export const sheetSecondaryButton =
  "flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-surface px-4 font-semibold text-slate-700 hover:bg-slate-50";
export const sheetDangerButton =
  "flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 bg-surface px-4 font-semibold text-red-700 hover:bg-red-50";

export default Sheet;
