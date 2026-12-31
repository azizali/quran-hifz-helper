import type { WordPart } from "./letters";

/**
 * How a word with marked letters can be drawn without changing its script.
 *
 * A browser colours a letter and its haraka as one, so a haraka alone is shown
 * by drawing the bare letter over it in ink. The mushaf fonts move some letters
 * a little when their haraka is gone, and swap others for another form, so the
 * two drawings are compared on a hidden canvas first.
 */
export type HarakaFit = {
  /** Colouring part of the word would change its shape (iOS, some IndoPak words): mark all of it. */
  whole: boolean;
  /** By letter: how far to move the bare letter, in em. Null when it can't cover its place exactly. */
  shifts: Record<number, number | null>;
};

const SIZE = 64;
const PAD = 40;
const INKED = 110;
/** How far a font may move a letter, as tried here, in canvas pixels. */
const REACH = 13;
/** The share of the bare letter that may miss its place before it would show as a double image. */
const MAX_MISS = 0.07;
/** A coloured word may differ this much in width, in em, through rounding alone. */
const MAX_WIDTH_CHANGE = 0.03;
/** Letters that don't join the next one, so the text before a split keeps its shape without a joiner. */
const JOINS_NEXT = /[^\s\p{M}اأإآٱدذرزژوؤءىة\u06E5\u06E6][\p{M}\uE000-\uF8FF]*$/u;
const JOINER = "\u200D";

let canvas: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number | null>();

const context = () => {
  canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  return canvas;
};

const prepare = (ctx: CanvasRenderingContext2D, family: string) => {
  ctx.font = `${SIZE}px ${family}`;
  ctx.direction = "rtl";
  ctx.textAlign = "right";
};

const widthOf = (ctx: CanvasRenderingContext2D, text: string) =>
  ctx.measureText(JOINS_NEXT.test(text) ? text + JOINER : text).width;

/** Moves nearest zero first, so the smallest one that fits is taken. */
const MOVES = Array.from({ length: REACH * 2 + 1 }, (_, i) => (i % 2 ? -(i + 1) / 2 : i / 2));

const measureShift = (ctx: CanvasRenderingContext2D, family: string, parts: WordPart[], index: number) => {
  const { text, bare } = parts[index];
  const before = parts.slice(0, index).map((p) => p.text).join("");
  const after = parts.slice(index + 1).map((p) => p.text).join("");
  const word = before + text + after;
  const stripped = before + bare + after;

  prepare(ctx, family);
  const width = Math.ceil(Math.max(ctx.measureText(word).width, ctx.measureText(stripped).width)) + PAD * 2;
  const height = SIZE * 3;
  const draw = (what: string) => {
    ctx.canvas.width = width;
    ctx.canvas.height = height;
    prepare(ctx, family);
    ctx.fillText(what, width - PAD, SIZE * 1.9);
    return ctx.getImageData(0, 0, width, height).data;
  };
  const full = draw(word);
  const without = draw(stripped);
  const inked = (pixels: Uint8ClampedArray, x: number, y: number) => pixels[(y * width + x) * 4 + 3] > INKED;

  const start = before ? widthOf(ctx, before) : 0;
  const end = after ? widthOf(ctx, before + text) : ctx.measureText(word).width;
  const right = Math.min(width, Math.round(width - PAD - start));
  const left = Math.max(0, Math.round(width - PAD - end));

  const letter: [number, number][] = [];
  for (let y = 0; y < height; y++) for (let x = left; x < right; x++) if (inked(without, x, y)) letter.push([x, y]);
  if (letter.length === 0) return null;

  let best = { move: 0, missed: Infinity };
  for (const move of MOVES) {
    const missed = letter.filter(([x, y]) => x + move < 0 || x + move >= width || !inked(full, x + move, y)).length;
    if (missed < best.missed - 2) best = { move, missed };
  }
  return best.missed <= Math.max(6, letter.length * MAX_MISS) ? best.move / SIZE : null;
};

/**
 * The width of the word on the page without its colours. Not taken from the
 * canvas, which spaces some words differently: in the IndoPak font it leaves
 * the space before a stop sign (ؕ ۚ ۖ) that the page closes up.
 */
const plainWidthOf = (element: HTMLElement, word: string) => {
  const plain = element.cloneNode(false) as HTMLElement;
  plain.textContent = word;
  plain.style.cssText = "position: absolute; visibility: hidden; white-space: nowrap";
  element.after(plain);
  const width = parseFloat(getComputedStyle(plain).width);
  plain.remove();
  return width;
};

/**
 * Measures a drawn word. `harakat` are the parts (places in `parts`) whose
 * haraka alone is marked, and `element` is the word with its colours on.
 */
export const measureHarakaFit = (element: HTMLElement, parts: WordPart[], harakat: number[]): HarakaFit => {
  const ctx = context();
  const none: HarakaFit = { whole: false, shifts: Object.fromEntries(harakat.map((i) => [i, null])) };
  if (!ctx) return none;

  const { fontFamily, fontSize, width } = getComputedStyle(element);
  const word = parts.map((p) => p.text).join("");
  const change = (parseFloat(width) - plainWidthOf(element, word)) / parseFloat(fontSize);
  if (Math.abs(change) > MAX_WIDTH_CHANGE) return { ...none, whole: true };

  return {
    whole: false,
    shifts: Object.fromEntries(
      harakat.map((i) => {
        const key = `${fontFamily}|${word}|${i}`;
        if (!cache.has(key)) cache.set(key, measureShift(ctx, fontFamily, parts, i));
        return [i, cache.get(key) ?? null];
      })
    ),
  };
};
