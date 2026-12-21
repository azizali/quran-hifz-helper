import { memo } from "react";
import { ayahKey } from "./mushafView";
import { surahs } from "../../_main/config";
import { arabicName } from "../../_main/surahSearch";
import type { QuranScript } from "../quranText";
import type { MushafGroup, MushafLine, MushafPage as MushafPageData } from "./mushafLayouts";

/**
 * How an ayah is inked: part of what plays, outside it (grey), playing, hidden
 * while memorizing, from a surah that only shares the page (faded), or the
 * start of a range being picked.
 */
export type AyahState = "in" | "out" | "active" | "concealed" | "foreign" | "pending";

/**
 * What a page needs to know about the ayat printed on it. Kept apart from the
 * page so the same page serves a surah and a playlist.
 */
export type PageView = {
  /** Every state but "active". Ayah 0 is the surah's banner and basmala. */
  stateOf: (surah: number, ayah: number) => Exclude<AyahState, "active">;
  /** The track an ayah plays, for scrolling to it while it plays. */
  trackUrlOf: (surah: number, ayah: number) => string | undefined;
  /** The playlist passage that starts at this ayah, so stepping to it can scroll here. */
  passageStartAt?: (surah: number, ayah: number) => number | undefined;
  /**
   * When set, each ayah's end mark is a button that picks a range, as the
   * number does in the ayah by ayah layout. Gives the mark's label.
   */
  markLabel?: (ayah: number, surah: number) => string;
  /** Which mushaf the page comes from: it sets the digits of the page number. */
  script: QuranScript;
};

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
// The Urdu forms of 4, 6 and 7 differ, as printed in IndoPak mushafs.
const URDU_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** "٥٦٢" or "۵۶۲": the page number as the printed mushaf writes it. */
const printedNumber = (n: number, script: PageView["script"]) => {
  const digits = script === "indopak" ? URDU_DIGITS : ARABIC_DIGITS;
  return String(n).replace(/\d/g, (d) => digits[Number(d)]);
};


type PageProps = {
  page: MushafPageData;
  view: PageView;
  /** The playing ayah as ayahKey() when it is on this page, else "": other pages need not redraw. */
  active: string;
};

const Group = ({ group, state, trackUrl, passage, markLabel, isLast }: {
  group: MushafGroup;
  state: AyahState;
  trackUrl?: string;
  passage?: number;
  markLabel?: string;
  isLast: boolean;
}) => {
  const mine = state !== "foreign" && group.ayah > 0;
  return (
    <span
      className="mushaf-ayah"
      data-surah={mine ? group.surah : undefined}
      data-ayah={mine ? group.ayah : undefined}
      data-state={state}
    >
      {group.words.map((word, i) => {
        const startsAyah = mine && i === 0 && group.startsAyah;
        const closesLine = isLast && i === group.words.length - 1;
        const isMark = mine && word.isEnd && markLabel !== undefined;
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
                    "data-passage": passage,
                    role: "button",
                    tabIndex: 0,
                    "aria-label": state === "concealed" ? `Show ayah ${group.ayah}` : `Ayah ${group.ayah}`,
                  }
                : isMark
                  ? { "data-mark": true, role: "button", tabIndex: 0, "aria-label": markLabel }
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

const Line = ({ line, view, active }: { line: MushafLine; view: PageView; active: string }) => {
  if (line.kind === "name") {
    const surah = surahs[line.surah - 1];
    return (
      <div
        className="mushaf-line mushaf-name"
        data-kind="name"
        data-surah={line.surah}
        data-passage={view.passageStartAt?.(line.surah, 1)}
      >
        <span lang="ar" dir="rtl">
          سورة {arabicName(line.surah)}
        </span>
        <span className="mushaf-name-latin">
          {surah.number}. {surah.name}
        </span>
      </div>
    );
  }

  const stateOf = (group: MushafGroup): AyahState => {
    if (line.kind === "basmala") return view.stateOf(line.surah, 0) === "foreign" ? "foreign" : "in";
    const base = view.stateOf(line.surah, group.ayah);
    // "out" too: a reader may choose to play from an ayah outside the range.
    return (base === "in" || base === "out") && active === ayahKey(line.surah, group.ayah) ? "active" : base;
  };

  return (
    <div className="mushaf-line" data-kind={line.kind} data-may-centre={line.mayCentre || undefined} dir="rtl" lang="ar">
      {line.groups.map((group, i) => {
        const state = stateOf(group);
        const playable = line.kind === "text" && state !== "foreign";
        return (
          <Group
            key={i}
            group={group}
            state={state}
            trackUrl={playable ? view.trackUrlOf(line.surah, group.ayah) : undefined}
            passage={playable && group.startsAyah ? view.passageStartAt?.(line.surah, group.ayah) : undefined}
            markLabel={playable ? view.markLabel?.(group.ayah, line.surah) : undefined}
            isLast={i === line.groups.length - 1}
          />
        );
      })}
    </div>
  );
};

/**
 * One printed page, laid out as the printed mushaf is: the juz and the surah
 * in the top margin, the lines inside an illuminated frame, and the page number
 * below in the mushaf's own digits, set in a small eight-pointed medallion.
 */
export const MushafPage = memo(({ page, view, active }: PageProps) => {
  const pageSurahs = [...new Set(page.lines.map((l) => l.surah))];
  const names = pageSurahs.map((n) => surahs[n - 1].name).join(", ");
  return (
    <section className="mushaf-page" aria-label={`Page ${page.page}`} data-page={page.page}>
      <header className="mushaf-page-head">
        {/* Both words every time: many readers know only one of them. */}
        <span className="mushaf-page-juz">{page.juz > 0 && `Juz/Para ${page.juz}`}</span>
        <span className="mushaf-page-surah" title={names}>
          <span className="sr-only">{names}</span>
          <span lang="ar" dir="rtl" aria-hidden="true">
            {pageSurahs.map((n) => `سورة ${arabicName(n)}`).join(" · ")}
          </span>
        </span>
      </header>
      <div className="mushaf-frame">
        <div className="mushaf-lines">
          {page.lines.map((line) => (
            <Line key={line.number} line={line} view={view} active={active} />
          ))}
        </div>
      </div>
      <footer className="mushaf-page-foot">
        <span
          className="mushaf-page-number"
          lang="ar"
          aria-label={`Page ${page.page}`}
          data-digits={String(page.page).length}
        >
          {printedNumber(page.page, view.script)}
        </span>
      </footer>
    </section>
  );
});
MushafPage.displayName = "MushafPage";
