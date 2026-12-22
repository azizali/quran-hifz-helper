import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useNearbyMushafPages } from "../hooks/useSurahText";
import {
  buildFlow,
  findAyah,
  firstPageOf,
  isOnScreen,
  isWithin,
  pageAt,
  pageCount,
  pagesAround,
  placeAt,
  scrollTopFor,
  sourceOf,
  sourcesOf,
  surahAt,
  surahBeingRead,
  yOf,
  type AyahRef,
  type AyahSpan,
  type PageMetrics,
  type Place,
} from "./mushafFlow";
import type { MushafLayout } from "./mushafLayouts";
import { fitPageElements, readPageMetrics, sameMetrics } from "./mushafPageFit";

/** The scroll has come to rest: long enough that a flick past many surahs names only the last. */
const REST_MS = 140;
/** Where on the screen a surah counts as being read: between these shares of its height (see surahBeingRead). */
const UPPER_MARK = 0.3;
const LOWER_MARK = 0.6;
/** Files are asked for this many pages before they are drawn. */
const PAGES_AHEAD = 2;
/** The keys that scroll. */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab"]);

type Params = {
  /** The scrolling element. Its pages are `.mushaf-page[data-page]`. */
  rootRef: RefObject<HTMLElement | null>;
  layout: MushafLayout;
  zoom: number;
  /** What Play plays: a surah, from its ayah `start`. */
  surahNumber: number;
  start: number;
  /** Where the reader asked to go, outside the pages. A new object is a new request. */
  destination: AyahRef;
  /** The ayah being recited, or null while only reading. */
  playing: AyahRef | null;
  /** An ayah tapped as where Play starts. */
  marked: AyahRef | null;
  /** An ayah to keep in sight, as marking moves on to it. A new object is a new request. */
  lookAt: AyahRef | null;
  /** The reader scrolled on to another surah, and the scroll has come to rest. */
  onRead: (surahNumber: number) => void;
  /**
   * How many times the reader has cleared the chip above Play. A new count is
   * told to onRead as the surah being read, as a scroll coming to rest would be:
   * the range or start that kept the surah fields where they were is gone.
   */
  cleared: number;
};

/**
 * All the pages of a mushaf in one scroll, with only those near the screen
 * drawn. The room for the rest is known beforehand (mushafFlow.ts), so pages
 * come and go at both ends without moving what is being read.
 *
 * The pages move by themselves only to show what the reader asked for outside
 * them (`destination`), and to follow the recitation. Once the reader has
 * scrolled the playing ayah off the screen they are left alone, until it is
 * back in sight or the reader comes back to it.
 */
export const useMushafFlow = ({
  rootRef,
  layout,
  zoom,
  surahNumber,
  start,
  destination,
  playing,
  marked,
  lookAt,
  onRead,
  cleared,
}: Params) => {
  const [metrics, setMetrics] = useState<PageMetrics | null>(null);
  const flow = useMemo(() => metrics && buildFlow(layout, metrics, zoom), [layout, metrics, zoom]);
  const [[from, to], setDrawn] = useState<[number, number]>(() => {
    const page = firstPageOf(layout, surahNumber);
    return [page, page];
  });
  const [reading, setReading] = useState(surahNumber);
  // The reader scrolled the playing ayah off the screen.
  const [strayed, setStrayed] = useState(false);
  // With nothing playing there is nothing to have strayed from, so the next recitation is followed.
  if (playing === null && strayed) setStrayed(false);

  const files = useNearbyMushafPages(
    [surahNumber, ...(playing ? [playing.surah] : []), ...(lookAt ? [lookAt.surah] : []), ...sourcesOf(layout, from - PAGES_AHEAD, to + PAGES_AHEAD)],
    layout
  );
  const pageData = (page: number) => files.get(sourceOf(layout, page))?.find((p) => p.page === page);
  const surahPages = files.get(surahNumber);
  const playingPages = playing ? files.get(playing.surah) : undefined;
  const playingSpan = useMemo(
    () => (playing && playingPages ? findAyah(playingPages, playing) : null),
    [playing, playingPages]
  );

  // What Play plays: where the reader is taken back to after scrolling away.
  const home: AyahRef = playing ?? marked ?? { surah: surahNumber, ayah: start };
  const { surah: homeSurah, ayah: homeAyah } = home;
  const homePages = files.get(homeSurah);
  const homeSpan = useMemo(
    () => (homePages ? findAyah(homePages, { surah: homeSurah, ayah: homeAyah }) : null),
    [homePages, homeSurah, homeAyah]
  );
  // Whether the way back is up the pages, for the arrow on its button.
  const [homeIsAbove, setHomeIsAbove] = useState(false);

  // What stays put when the pages change size: the top of the screen.
  const placeRef = useRef<Place | null>(null);
  // The reader's own scrolling, as opposed to the pages being moved for them.
  const byHandRef = useRef(false);

  const redraw = () => {
    const root = rootRef.current;
    if (!root || !flow) return;
    const next = pagesAround(flow, root.scrollTop, root.clientHeight);
    setDrawn((drawn) => (drawn[0] === next[0] && drawn[1] === next[1] ? drawn : next));
  };

  const scrollTo = (top: number) => {
    const root = rootRef.current;
    if (!root || !flow) return;
    byHandRef.current = false;
    root.scrollTop = top;
    placeRef.current = placeAt(flow, root.scrollTop);
    redraw();
  };

  /** A playing ayah is shown with the lines before it; anything else from its start. */
  const show = (span: AyahSpan, { ayah }: AyahRef, recited = false) => {
    const root = rootRef.current;
    if (!root || !flow) return;
    scrollTo(recited ? yOf(flow, span.first) - root.clientHeight * 0.25 : scrollTopFor(flow, span, ayah, root.clientHeight));
  };

  const readMetrics = useEffectEvent(() => {
    const root = rootRef.current;
    const next = root && readPageMetrics(root, layout, zoom);
    if (next) setMetrics((current) => (current && sameMetrics(current, next) ? current : next));
  });

  // ─── Pages as they arrive ───
  useLayoutEffect(() => {
    const root = rootRef.current;
    const arrived = Array.from(root?.querySelectorAll<HTMLElement>(".mushaf-page[data-page]:not([data-fit])") ?? []);
    if (!root || arrived.length === 0) return;
    const { scrollTop } = root;
    fitPageElements(arrived, layout);
    // At the end of the mushaf, measuring can shorten the scroll for a moment.
    if (root.scrollTop !== scrollTop) root.scrollTop = scrollTop;
    root.dataset.fit = "done";
    readMetrics();
  });

  // The mushaf font may still be on its way. Its letters have other widths, but the pages keep their height.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !document.fonts) return;
    let cancelled = false;
    const refit = () => {
      if (!cancelled) fitPageElements(Array.from(root.querySelectorAll<HTMLElement>(".mushaf-page[data-fit]")), layout);
    };
    const family = getComputedStyle(root).getPropertyValue("--mushaf-font").trim();
    if (family) document.fonts.load(`20px ${family}`).then(refit, () => {});
    document.fonts.ready.then(refit, () => {});
    return () => {
      cancelled = true;
    };
  }, [rootRef, layout]);

  // A turned phone, the controls sliding away or another page colour: every page has a new size.
  const ready = flow !== null || surahPages !== undefined;
  const onResize = useEffectEvent(() => {
    readMetrics();
    redraw();
  });
  useEffect(() => {
    const root = rootRef.current;
    const sheet = root?.querySelector(".mushaf-sheet");
    if (!root || !sheet || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => onResize());
    observer.observe(root);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, [rootRef, ready]);

  // New sizes keep the line at the top of the screen where it is.
  const keepPlace = useEffectEvent(() => {
    if (flow && placeRef.current) scrollTo(yOf(flow, placeRef.current));
  });
  useLayoutEffect(() => keepPlace(), [flow]);

  // ─── Going where the reader asked ───
  const arrivedRef = useRef<AyahRef | null>(null);
  const goToDestination = useEffectEvent(() => {
    const root = rootRef.current;
    if (!root || !flow || !surahPages || arrivedRef.current === destination) return;
    const opening = arrivedRef.current === null;
    arrivedRef.current = destination;
    const target = opening ? { surah: surahNumber, ayah: start } : destination;
    const span = findAyah(surahPages, target);
    setReading(target.surah);
    if (!span) return;
    // A start picked from the From list stays where it is when it is in sight; a surah always opens at its top.
    const inSight = !opening && target.ayah > 1 && isOnScreen(flow, span, root.scrollTop, root.clientHeight);
    if (!inSight) show(span, target);
  });
  useLayoutEffect(() => goToDestination(), [destination, surahPages, flow]);

  // ─── Keeping an ayah in sight ───
  // Marking moves on to the next ayah; it is brought up the screen unless it already sits clear of both edges.
  const lookedRef = useRef<AyahRef | null>(lookAt);
  const lookPages = lookAt ? files.get(lookAt.surah) : undefined;
  const keepInSight = useEffectEvent(() => {
    const root = rootRef.current;
    if (!root || !flow || !lookAt || !lookPages || lookedRef.current === lookAt) return;
    lookedRef.current = lookAt;
    const span = findAyah(lookPages, lookAt);
    if (!span) return;
    const room = root.clientHeight;
    if (!isWithin(flow, span, root.scrollTop + room * 0.08, root.scrollTop + room * 0.8)) {
      scrollTo(yOf(flow, span.first) - room * 0.3);
    }
  });
  useLayoutEffect(() => keepInSight(), [lookAt, lookPages, flow]);

  // ─── Following the recitation ───
  // The player scrolls to each ayah itself (scrollTrackIntoView) when it is
  // drawn; this takes over when it is further away, or in the next surah.
  const follow = useEffectEvent(() => {
    const root = rootRef.current;
    if (!root || !flow || !playing || !playingSpan) return;
    if (isOnScreen(flow, playingSpan, root.scrollTop, root.clientHeight)) {
      setStrayed(false);
      return;
    }
    if (strayed) return;
    byHandRef.current = false;
    const isDrawn = playingSpan.first.page >= from && playingSpan.first.page <= to;
    if (!isDrawn || playing.surah !== surahNumber) show(playingSpan, playing, true);
  });
  const isPlaced = flow !== null;
  useEffect(() => follow(), [playingSpan, isPlaced]);

  // ─── The reader scrolling ───
  const restTimer = useRef(0);
  const onRest = useEffectEvent(() => {
    const root = rootRef.current;
    if (!root || !flow || !byHandRef.current) return;
    const { scrollTop, clientHeight, scrollHeight } = root;
    const surahOn = (y: number) => surahAt(flow, pageData, y) ?? sourceOf(layout, pageAt(flow, y));
    // At the very end the last surah may never reach the middle.
    const atEnd = scrollTop + clientHeight >= scrollHeight - 2;
    const next = atEnd
      ? surahOn(scrollHeight)
      : surahBeingRead(reading, surahOn(scrollTop + clientHeight * UPPER_MARK), surahOn(scrollTop + clientHeight * LOWER_MARK));
    setReading(next);
    if (next !== surahNumber) onRead(next);
  });
  const onScroll = useEffectEvent(() => {
    const root = rootRef.current;
    if (!root || !flow) return;
    placeRef.current = placeAt(flow, root.scrollTop);
    redraw();
    if (!byHandRef.current) return;
    if (playingSpan) setStrayed(!isOnScreen(flow, playingSpan, root.scrollTop, root.clientHeight));
    if (homeSpan) setHomeIsAbove(yOf(flow, homeSpan.first) < root.scrollTop);
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => onRest(), REST_MS);
  });
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scrolled = () => onScroll();
    const byHand = () => {
      byHandRef.current = true;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) byHand();
    };
    // A press on the element itself, not on a page, is one on its scrollbar.
    const onMouseDown = (e: MouseEvent) => {
      if (e.target === root) byHand();
    };
    root.addEventListener("scroll", scrolled, { passive: true });
    root.addEventListener("touchmove", byHand, { passive: true });
    root.addEventListener("wheel", byHand, { passive: true });
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("mousedown", onMouseDown);
    const timer = restTimer;
    return () => {
      root.removeEventListener("scroll", scrolled);
      root.removeEventListener("touchmove", byHand);
      root.removeEventListener("wheel", byHand);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("mousedown", onMouseDown);
      window.clearTimeout(timer.current);
    };
  }, [rootRef]);

  // ─── Letting go ───
  // Only the reader's own clearing counts. A marked start also ends when Play
  // starts, and then the surah fields stay with what plays.
  const letGo = useEffectEvent(() => {
    if (reading !== surahNumber) onRead(reading);
  });
  useEffect(() => letGo(), [cleared]);

  // ─── Coming back ───
  const comeBack = () => {
    if (!homeSpan) return;
    setStrayed(false);
    setReading(homeSurah);
    show(homeSpan, home, playing !== null);
  };

  const last = pageCount(layout);
  return {
    /** Whether there is a page to draw yet. */
    ready,
    /** The pages to draw, in order. `data` is missing while a page loads; `height` is the room it takes. */
    pages: Array.from({ length: to - from + 1 }, (_, i) => {
      const page = from + i;
      return { page, data: pageData(page), height: flow ? flow.tops[page] - flow.tops[page - 1] : undefined };
    }),
    /** The room of the pages before and after the drawn ones, in px. */
    above: flow ? flow.tops[from - 1] - flow.tops[0] : 0,
    below: flow ? flow.tops[last] - flow.tops[to] : 0,
    /** The pages follow the recitation; off, nothing scrolls them but the reader. */
    isFollowing: playing !== null && !strayed,
    /** What Play plays, when the reader has scrolled away from it. */
    awayFrom: (playing ? strayed : reading !== homeSurah) ? home : null,
    /** Whether what Play plays is up the pages from the screen. */
    homeIsAbove,
    comeBack,
    /** A tap in a surah makes it the one being read. */
    readHere: setReading,
  };
};
