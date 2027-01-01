import { useEffect, useEffectEvent, type RefObject } from "react";
import { isTopSheet, pushSheet } from "./openSheets";

let modalsOpen = 0;

/** Keeps focus, taps and screen readers out of the app while a modal is over it. Returns what lets them back in. */
export const holdApp = () => {
  const app = document.getElementById("root");
  modalsOpen++;
  app?.setAttribute("inert", "");
  return () => {
    modalsOpen--;
    if (modalsOpen === 0) app?.removeAttribute("inert");
  };
};

type UseDialogOptions = {
  open: boolean;
  onClose: () => void;
  /** Nothing behind it can be used meanwhile. It must then be drawn on the body, outside the app. */
  modal: boolean;
};

/**
 * What every panel over the app does: focus moves into it and comes back to
 * what opened it, and Escape or Android's back closes the one on top.
 */
export const useDialog = (panelRef: RefObject<HTMLElement | null>, { open, onClose, modal }: UseDialogOptions) => {
  // The latest onClose, for the key listener set up once per opening.
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const letGo = modal ? holdApp() : undefined;
    const panel = panelRef.current;
    const autofocus = panel?.querySelector<HTMLElement>("[autofocus], [data-autofocus]");
    (autofocus ?? panel)?.focus({ preventScroll: true });

    const closeThis = () => close();
    const removeSheet = pushSheet(closeThis);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !isTopSheet(closeThis)) return;
      e.stopPropagation();
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      removeSheet();
      letGo?.(); // first, or the opener could not take the focus back
      opener?.focus?.({ preventScroll: true });
    };
  }, [open, modal, panelRef]);
};
