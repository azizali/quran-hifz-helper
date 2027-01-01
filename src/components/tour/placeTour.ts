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

/** As much of it as the screen shows; null for nothing. */
export const onScreen = (box: Box | null, screen: Size): Box | null => {
  if (!box) return null;
  const top = Math.max(0, box.top);
  const left = Math.max(0, box.left);
  const height = Math.min(screen.height, box.top + box.height) - top;
  const width = Math.min(screen.width, box.left + box.width) - left;
  return height > 0 && width > 0 ? { top, left, width, height } : null;
};

/** Four panes that take the taps everywhere but on what is lit. */
export const shadesAround = ({ top, left, width, height }: Box) => [
  { top: 0, left: 0, right: 0, height: top },
  { top: top + height, left: 0, right: 0, bottom: 0 },
  { top, left: 0, width: left, height },
  { top, left: left + width, right: 0, height },
];

/** How much of one the other lies over. */
const covers = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)) *
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));

/**
 * Where the card goes: under what is lit, above it, or on a phone held sideways to
 * its right, wherever it fits. Where it fits nowhere, in the place along the foot or
 * the top of the screen that covers the least of it. In the middle with nothing lit.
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
  const right = Math.max(GAP, screen.width - card.width - GAP);
  const foot = Math.max(GAP, screen.height - card.height - GAP);
  const places = [foot, GAP].flatMap((top) => [left, right, GAP].map((x) => ({ top, left: x })));
  return places.reduce((best, place) => (covers(lit, { ...place, ...card }) < covers(lit, { ...best, ...card }) ? place : best));
};
