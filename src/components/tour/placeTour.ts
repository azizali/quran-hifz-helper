export type Box = { top: number; left: number; width: number; height: number };
type Size = { width: number; height: number };

/** Room between the lit part and the card, and between the card and the edge of the screen. */
const GAP = 12;
/** The light reaches this far round what it is on. */
const LIGHT_PAD = 4;

/** One box round all of them, or null for none. */
export const around = (boxes: Box[]): Box | null => {
  if (boxes.length === 0) return null;
  const top = Math.min(...boxes.map((b) => b.top));
  const left = Math.min(...boxes.map((b) => b.left));
  const bottom = Math.max(...boxes.map((b) => b.top + b.height));
  const right = Math.max(...boxes.map((b) => b.left + b.width));
  return {
    top: top - LIGHT_PAD,
    left: left - LIGHT_PAD,
    width: right - left + LIGHT_PAD * 2,
    height: bottom - top + LIGHT_PAD * 2,
  };
};

/**
 * Where the card goes: under what is lit, above it, or on a phone held sideways to
 * its right, wherever it fits. Over the foot of it when it fills the screen, as the
 * ayahs do. In the middle with nothing lit.
 */
export const placeCard = (lit: Box | null, card: Size, screen: Size): { top: number; left: number } => {
  if (!lit) return { top: (screen.height - card.height) / 2, left: (screen.width - card.width) / 2 };
  const centred = lit.left + lit.width / 2 - card.width / 2;
  const left = Math.max(GAP, Math.min(centred, screen.width - card.width - GAP));
  const under = lit.top + lit.height + GAP;
  if (under + card.height + GAP <= screen.height) return { top: under, left };
  const above = lit.top - GAP - card.height;
  if (above >= GAP) return { top: above, left };
  const beside = lit.left + lit.width + GAP;
  if (beside + card.width + GAP <= screen.width) {
    return { top: Math.max(GAP, Math.min(lit.top, screen.height - card.height - GAP)), left: beside };
  }
  return { top: Math.max(GAP, Math.min(lit.top + lit.height, screen.height) - card.height - GAP), left };
};
