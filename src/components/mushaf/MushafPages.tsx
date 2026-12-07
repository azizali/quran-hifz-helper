import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { surahs } from "../../_main/config";
import { arabicName } from "../../_main/surahSearch";
import type { TrackObject, TrackUrl } from "../../_main/types";
import type { PlayerMode } from "../controls/RangeBar";
import { useMushafPages } from "../hooks/useSurahText";
import { findMushafLayout, type MushafGroup, type MushafLayout, type MushafLine, type MushafPage } from "./mushafLayouts";

type MushafPagesProps = {
  layout: MushafLayout;
  surahNumber: number;
  ayatRange: [number, number];
  /** Tracks of the selected range, in order. Only these can be played. */
  tracksToPlay: TrackObject[];
  activeTrackUrl: TrackUrl;
  onPlayTrack: (track: TrackUrl) => void;
  /** An ayah outside the range was tapped; the parent confirms before leaving the range. */
  onPlayOutsideRange: (ayatNumber: number) => void;
  mode: PlayerMode;
  revealed: Record<string, boolean>;
  onToggleReveal: (ayatNumber: number) => void;
  /** Reader's text size, 1 = default. Here it sets how wide a page may grow. */
  textScale: number;
};

/** Font size the lines are measured at, before each page is scaled to its width. */
const MEASURE_PX = 20;
/** A closing line this much narrower than its page's widest is centred instead of stretched. */
const SHORT_LINE = 0.8;

type AyahState = "in" | "out" | "active" | "concealed" | "foreign";

type PageProps = {
  page: MushafPage;
  surahNumber: number;
  start: number;
  end: number;
  /** The playing ayah when it is on this page, else 0: other pages need not redraw. */
  activeAyah: number;
  memorizing: boolean;
  revealed: Record<string, boolean>;
  trackUrlOf: (ayah: number) => string | undefined;
};

const Group = ({ group, state, trackUrl, isLast }: { group: MushafGroup; state: AyahState; trackUrl?: string; isLast: boolean }) => {
  const mine = state !== "foreign" && group.ayah > 0;
  return (
    <span className="mushaf-ayah" data-ayah={mine ? group.ayah : undefined} data-state={state}>
      {group.words.map((word, i) => {
        const startsAyah = mine && i === 0 && group.startsAyah;
        const closesLine = isLast && i === group.words.length - 1;
        return (
          <span key={i} className="contents">
            <span
              className={word.isEnd ? "w e" : "w"}
              data-last={closesLine || undefined}
              // The first word of an ayah stands for it: playback scrolls to it, the keyboard stops on it.
              {...(startsAyah
                ? {
                    "data-ayah-start": group.ayah,
                    "data-track-url": trackUrl,
                    role: "button",
                    tabIndex: 0,
                    "aria-label": state === "concealed" ? `Show ayah ${group.ayah}` : `Ayah ${group.ayah}`,
                  }
                : null)}
            >
              {word.text}
            </span>
            {/* The gap after an ayah's mark belongs to no ayah, so it never takes a highlight. */}
            {word.isEnd && !closesLine && <span className="sp" aria-hidden="true" />}
          </span>
        );
      })}
    </span>
  );
};

const Line = ({ line, props }: { line: MushafLine; props: PageProps }) => {
  if (line.kind === "name") {
    const surah = surahs[line.surah - 1];
    return (
      <div className="mushaf-line mushaf-name" data-kind="name" data-surah={line.surah}>
        <span lang="ar" dir="rtl">
          سورة {arabicName(line.surah)}
        </span>
        <span className="mushaf-name-latin">
          {surah.number}. {surah.name}
        </span>
      </div>
    );
  }

  const { surahNumber, start, end, activeAyah, memorizing, revealed, trackUrlOf } = props;
  const foreign = line.surah !== surahNumber;
  const stateOf = (group: MushafGroup): AyahState => {
    if (foreign || line.kind === "basmala") return foreign ? "foreign" : "in";
    if (memorizing && !revealed[group.ayah]) return "concealed";
    if (group.ayah === activeAyah) return "active";
    return group.ayah >= start && group.ayah <= end ? "in" : "out";
  };

  return (
    <div className="mushaf-line" data-kind={line.kind} data-may-centre={line.mayCentre || undefined} dir="rtl" lang="ar">
      {line.groups.map((group, i) => (
        <Group
          key={i}
          group={group}
          state={line.kind === "basmala" && !foreign ? "in" : stateOf(group)}
          trackUrl={foreign || line.kind !== "text" ? undefined : trackUrlOf(group.ayah)}
          isLast={i === line.groups.length - 1}
        />
      ))}
    </div>
  );
};

const Page = memo((props: PageProps) => {
  const { page } = props;
  const names = [...new Set(page.lines.map((l) => l.surah))].map((n) => surahs[n - 1].name).join(", ");
  return (
    <section className="mushaf-page" aria-label={`Page ${page.page}`} data-page={page.page}>
      <header className="mushaf-page-head">
        <span className="truncate">{names}</span>
        {/* Both words every time: many readers know only one of them. */}
        {page.juz > 0 && (
          <span className="shrink-0 tabular-nums">
            Juz {page.juz} · Para {page.juz}
          </span>
        )}
      </header>
      <div className="mushaf-lines">
        {page.lines.map((line) => (
          <Line key={line.number} line={line} props={props} />
        ))}
      </div>
      <footer className="mushaf-page-foot tabular-nums">{page.page}</footer>
    </section>
  );
});
Page.displayName = "MushafPage";

/**
 * The surah as it is printed: the pages of a mushaf, each line holding the
 * words it holds in print and stretched to the page's width. Memorizing from a
 * page fixes where an ayah sits on it, which a list of rows cannot give.
 *
 * A tap on an ayah plays it (in Memorize mode: shows or hides it). The range
 * is shown by ink: ayat outside it are grey. Lines of the surah before or after
 * that share a page are printed too, faded.
 *
 * Fitting: a line's words are laid out at a fixed size and measured once; each
 * page is then scaled so its widest line exactly fills the width (see .mushaf-line).
 */
export const MushafPages = ({
  layout,
  surahNumber,
  ayatRange,
  tracksToPlay,
  activeTrackUrl,
  onPlayTrack,
  onPlayOutsideRange,
  mode,
  revealed,
  onToggleReveal,
  textScale,
}: MushafPagesProps) => {
  const pages = useMushafPages(surahNumber, layout);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // Counts the fits: a fit changes every line's height, so the scroll position is set again after it.
  const [fits, setFits] = useState(0);
  const [start, end] = ayatRange;
  const memorizing = mode === "memorize";
  const script = findMushafLayout(layout)?.script ?? "uthmani";

  const trackOf = useMemo(() => {
    const map = new Map<number, TrackUrl>();
    for (const track of tracksToPlay) if (track.surahNumber === surahNumber) map.set(track.ayatNumber, track.trackUrl);
    return map;
  }, [tracksToPlay, surahNumber]);
  const trackUrlOf = useMemo(() => (ayah: number) => trackOf.get(ayah), [trackOf]);

  const activeAyah = useMemo(() => {
    for (const [ayah, url] of trackOf) if (url === activeTrackUrl) return ayah;
    return 0;
  }, [trackOf, activeTrackUrl]);

  // Measure every line at one size, then let CSS scale each page to its width.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !pages) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      root.dataset.fit = "measuring";
      const measured = Array.from(root.querySelectorAll<HTMLElement>(".mushaf-page"), (pageEl) => {
        const lines = Array.from(pageEl.querySelectorAll<HTMLElement>('.mushaf-line:not([data-kind="name"])'));
        return { pageEl, lines, widths: lines.map((line) => line.offsetWidth) };
      });
      for (const { pageEl, lines, widths } of measured) {
        const widest = Math.max(1, ...widths);
        pageEl.style.setProperty("--natural", String(widest));
        lines.forEach((line, i) =>
          line.toggleAttribute("data-short", line.hasAttribute("data-may-centre") && widths[i] < widest * SHORT_LINE)
        );
      }
      root.dataset.fit = "done";
      setFits((n) => n + 1);
    };
    measure();
    // The mushaf font may still be on its way; its letters have other widths.
    const family = getComputedStyle(root).getPropertyValue("--mushaf-font").trim();
    if (family && document.fonts?.load) {
      document.fonts.load(`${MEASURE_PX}px ${family}`).then(measure, () => {});
    }
    document.fonts?.ready.then(measure, () => {});
    return () => {
      cancelled = true;
    };
  }, [pages, layout]);

  // Bring the start of the range into view when it changes or the pages arrive.
  // From ayah 1 that is the surah's banner, which may sit part-way down a page.
  useEffect(() => {
    const root = rootRef.current;
    const target =
      (start === 1 && root?.querySelector<HTMLElement>(`.mushaf-name[data-surah="${surahNumber}"]`)) ||
      root?.querySelector<HTMLElement>(`[data-ayah-start="${start}"]`);
    if (!root || !target) return;
    const offset = target.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop += offset - 40;
  }, [start, surahNumber, pages, layout, fits]);

  const act = (target: EventTarget) => {
    const ayahEl = (target as HTMLElement).closest<HTMLElement>("[data-ayah]");
    if (!ayahEl) return false;
    const ayah = Number(ayahEl.dataset.ayah);
    if (memorizing) onToggleReveal(ayah);
    else {
      const track = trackOf.get(ayah);
      if (track) onPlayTrack(track);
      else onPlayOutsideRange(ayah);
    }
    return true;
  };

  return (
    <div
      ref={rootRef}
      data-ayat-list
      data-script={script}
      data-layout={layout}
      className="player-list mushaf min-h-0 flex-1 overflow-y-auto"
      style={{ "--ayah-scale": textScale } as React.CSSProperties}
      onClick={(e) => act(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && act(e.target)) e.preventDefault();
      }}
    >
      {memorizing && pages && (
        <p className="mushaf-tip">Tap an ayah to show it. Tap it again to hide it.</p>
      )}
      {pages ? (
        pages.map((page) => {
          const onPage = page.lines.some((l) => l.surah === surahNumber && l.groups.some((g) => g.ayah === activeAyah));
          return (
            <Page
              key={page.page}
              page={page}
              surahNumber={surahNumber}
              start={start}
              end={end}
              activeAyah={onPage ? activeAyah : 0}
              memorizing={memorizing}
              revealed={revealed}
              trackUrlOf={trackUrlOf}
            />
          );
        })
      ) : (
        <p className="px-4 py-6 text-sm text-slate-500">Loading the pages…</p>
      )}
    </div>
  );
};

export default MushafPages;
