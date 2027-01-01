// The Hifz Helper mark: a masjid in the shape of an h, with a second, slimmer h
// inside it. The minaret is the h's stem, the dome its arch and the door its opening.
// Shared by the app icons, the store images and the demo video.

const COLOURS = { ground: '#FFD23F', ink: '#1F2A44', line: '#FFFFFF' };

/** What the mark fills in its own units. */
const BOX = { x: 195, y: 29, width: 652, height: 832 };

const MINARET = 'M236 850V344H206V292H250V190L306 40L362 190V292H406V344H376V850Z';
const DOME =
  'M376 850V514C470 497 552 465 574 368C596 465 836 481 836 627C836 658 822 679 800 697V850H644V701C644 645 590 629 548 588C506 629 412 645 412 719V850Z';
const CRESCENT =
  'M27.9 -55.366A62 62 0 1 0 27.9 55.366A55.428 55.428 0 0 1 27.9 -55.366Z';
const INNER_H = 'M306 212V780M306 719C306 588 520 588 568 492C616 571 724 571 724 661V780';

/** The mark's shapes, for inside an <svg>. On a ground of its own, give `line` the ground's colour. */
const markShapes = ({ ink = COLOURS.ink, line = COLOURS.line } = {}) =>
  `<g fill="${ink}" stroke="${ink}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"><path d="${MINARET}"/><path d="${DOME}"/><path d="M574 390V322"/></g>` +
  `<path transform="translate(574 262) rotate(-35)" d="${CRESCENT}" fill="${ink}"/>` +
  `<path d="${INNER_H}" fill="none" stroke="${line}" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/>`;

/**
 * The mark in the middle of a canvas.
 * @param {object} o
 * @param {number} o.w canvas width
 * @param {number} o.h canvas height
 * @param {number} o.frac mark height as a share of the shorter side
 * @param {string|null} [o.ground] background colour, null for transparent
 * @param {'square'|'rounded'|'circle'} [o.shape]
 * @param {string} [o.ink]
 * @param {string} [o.line]
 */
const markSvg = ({ w, h, frac, ground = COLOURS.ground, shape = 'square', ink, line }) => {
  const k = (frac * Math.min(w, h)) / BOX.height;
  const fill = `fill="${ground}"`;
  const back = !ground
    ? ''
    : shape === 'circle'
      ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}" ${fill}/>`
      : `<rect width="${w}" height="${h}" ${shape === 'rounded' ? `rx="${w * 0.2227}" ` : ''}${fill}/>`;
  const middle = `translate(${w / 2} ${h / 2}) scale(${+k.toFixed(5)}) translate(-${BOX.x + BOX.width / 2} -${BOX.y + BOX.height / 2})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${back}<g transform="${middle}">${frac ? markShapes({ ink, line }) : ''}</g></svg>`;
};

/** The mark's height on a full icon tile. */
const TILE = 0.76;

module.exports = { COLOURS, TILE, markSvg };
