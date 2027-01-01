import type { ReactNode } from "react";
import { useAppVersion } from "../../_main/appVersion";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { Sheet, SheetBody, SheetHeader } from "../ui/Sheet";
import { QURAN_SCRIPTS, TAJWEED_LEGEND, TRANSLATIONS, type Translation } from "../quranText";
import { MUSHAF_LAYOUTS } from "../mushaf/mushafLayouts";
import { selectFieldChevronClass, selectFieldClass } from "./selectStyles";
import type { ReadingSettings } from "../hooks/useReadingSettings";
import { MUSHAF_PALETTES, type Appearance, type Look } from "../hooks/useAppearance";
import { PAGE_ZOOM_STEPS } from "../mushaf/useMushafZoom";

const CONTACT_URL = "https://azizali.com/contact";

type TextSettingsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reading: ReadingSettings;
  look: Look;
  onTakeTour: () => void;
  onOpenBackup: () => void;
};

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: "system", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** The bundled translations, grouped by language in list order. */
const TRANSLATION_GROUPS = TRANSLATIONS.reduce<Map<string, Translation[]>>(
  (groups, t) => groups.set(t.language, [...(groups.get(t.language) ?? []), t]),
  new Map()
);

/** Text sizes, as a multiple of the default. */
const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.4];

const nearestScaleIndex = (scale: number) =>
  TEXT_SCALES.reduce((best, s, i) => (Math.abs(s - scale) < Math.abs(TEXT_SCALES[best] - scale) ? i : best), 1);

const rowTitle = "block text-sm font-semibold text-slate-900";
const rowHint = "block text-xs text-slate-500";
const radio = "h-4 w-4 shrink-0 accent-primary";

/** A name on the left, its control on the right. */
const SettingRow = ({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) => (
  <div className="flex min-h-14 items-center justify-between gap-3 py-2">
    <span className="min-w-0">
      <span className={rowTitle}>{title}</span>
      {hint && <span className={`${rowHint} tabular-nums`}>{hint}</span>}
    </span>
    {children}
  </div>
);

/** The layout in small: rows of ayat, or a framed page. */
const LayoutPicture = ({ pages }: { pages: boolean }) => (
  <svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {pages ? (
      <>
        <rect x="8" y="3" width="28" height="38" rx="3" />
        <path d="M14 11h16M14 16.5h16M14 22h16M14 27.5h16M14 33h16" strokeWidth="1.75" />
      </>
    ) : (
      <>
        <circle cx="7" cy="9" r="3" />
        <circle cx="7" cy="30" r="3" />
        <path d="M16 8h24M26 14h14M16 29h24M26 35h14" />
        <path d="M3 21.5h38" strokeWidth="1" opacity=".5" />
      </>
    )}
  </svg>
);

/** Tajweed colours, kept with the one script that has them. Turning them on chooses that script. */
const TajweedSwitch = ({ on, scriptChosen, onChange }: { on: boolean; scriptChosen: boolean; onChange: (on: boolean) => void }) => (
  <div className="pb-2 pl-7">
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span>
        <span className={rowTitle}>Tajweed colours</span>
        <span className={rowHint}>{scriptChosen ? "Colours letters by their rule" : "Only in Uthmani; turning on switches to it"}</span>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="switch shrink-0" />
    </label>
    {on && (
      <ul className="mb-1 mt-1 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-700">
        {TAJWEED_LEGEND.map(({ label, rules }) => (
          <li key={label} className="flex items-center gap-2">
            <span className="flex shrink-0 gap-0.5" aria-hidden="true">
              {rules.map((rule) => (
                <span key={rule} className={`tj-${rule} block h-3 w-3 rounded-sm bg-current`} />
              ))}
            </span>
            {label}
          </li>
        ))}
      </ul>
    )}
  </div>
);

type SizeRowProps = {
  title: string;
  /** "page" or "text", for the buttons' names. */
  what: string;
  hint?: string;
  value: number;
  smaller: number | undefined;
  larger: number | undefined;
  onChange: (value: number) => void;
};

const sizeButton =
  "grid h-11 w-12 place-items-center font-semibold text-slate-700 hover:bg-indigo-50 hover:text-primary disabled:text-slate-300 disabled:hover:bg-transparent";

/** Smaller, how large it is now, larger. */
const SizeRow = ({ title, what, hint, value, smaller, larger, onChange }: SizeRowProps) => (
  <SettingRow
    title={title}
    hint={
      value === 1 ? (
        hint
      ) : (
        <button type="button" onClick={() => onChange(1)} className="-my-1 py-1 font-semibold text-primary">
          Reset to 100%
        </button>
      )
    }
  >
    <div className="flex shrink-0 items-center rounded-lg border border-slate-300" role="group" aria-label={title}>
      <button
        type="button"
        className={`${sizeButton} rounded-l-lg text-sm`}
        aria-label={`Smaller ${what}`}
        disabled={smaller === undefined}
        onClick={() => smaller !== undefined && onChange(smaller)}
      >
        A−
      </button>
      <span className="w-11 text-center text-sm tabular-nums text-slate-600">{Math.round(value * 100)}%</span>
      <button
        type="button"
        className={`${sizeButton} rounded-r-lg text-lg`}
        aria-label={`Larger ${what}`}
        disabled={larger === undefined}
        onClick={() => larger !== undefined && onChange(larger)}
      >
        A+
      </button>
    </div>
  </SettingRow>
);

/** Script (with tajweed under the one that has it), translation and text size. */
const AyahByAyahSettings = ({ reading }: { reading: ReadingSettings }) => {
  const { script, tajweed, textScale, translation } = reading;
  const sizeIndex = nearestScaleIndex(textScale);
  return (
    <>
      <fieldset data-tour="scripts">
        <legend className={`${rowTitle} pb-1 pt-3`}>Script</legend>
        {QURAN_SCRIPTS.map((option) => {
          const selected = option.id === script;
          return (
            <div key={option.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="quran-script"
                  value={option.id}
                  checked={selected}
                  onChange={() => reading.setScript(option.id)}
                  className={radio}
                />
                <span className="shrink-0">
                  <span className={`block text-sm ${selected ? "font-semibold text-primary" : "text-slate-900"}`}>{option.label}</span>
                  <span className={rowHint}>{option.hint}</span>
                </span>
                <span className="script-sample min-w-0 flex-1 text-slate-900" data-script={option.id} lang="ar" dir="rtl">
                  {option.sample}
                </span>
              </label>
              {option.id === "uthmani" && (
                <TajweedSwitch
                  on={selected && tajweed}
                  scriptChosen={selected}
                  onChange={(on) => {
                    if (on) reading.setScript("uthmani");
                    reading.setTajweed(on);
                  }}
                />
              )}
            </div>
          );
        })}
      </fieldset>

      <SizeRow
        title="Text size"
        what="text"
        value={TEXT_SCALES[sizeIndex]}
        smaller={TEXT_SCALES[sizeIndex - 1]}
        larger={TEXT_SCALES[sizeIndex + 1]}
        onChange={reading.setTextScale}
      />

      <div className="pb-3 pt-2">
        <label htmlFor="translation" className={`${rowTitle} pb-1.5`}>
          Translation
        </label>
        <span className="relative flex items-center">
          <select
            id="translation"
            className={selectFieldClass}
            value={translation?.id ?? ""}
            onChange={(e) => reading.setTranslationId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Off (Arabic only)</option>
            {[...TRANSLATION_GROUPS].map(([language, options]) => (
              <optgroup key={language} label={language}>
                {options.map((t) => (
                  <option key={t.id} value={t.id}>
                    {language}: {t.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <ChevronDownIcon className={selectFieldChevronClass} />
        </span>
      </div>
    </>
  );
};

/** Which mushaf, how large its pages are and their colour. */
const MushafSettings = ({ reading, look }: { reading: ReadingSettings; look: Look }) => {
  const { pageLayout, pageZoom } = reading;
  return (
    <>
      <fieldset data-tour="mushafs">
        <legend className={`${rowTitle} pb-1 pt-3`}>Mushaf</legend>
        {MUSHAF_LAYOUTS.map((option) => {
          const selected = option.id === pageLayout;
          return (
            <label key={option.id} className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="page-layout"
                value={option.id}
                checked={selected}
                onChange={() => reading.setPageLayout(option.id)}
                className={radio}
              />
              <span>
                <span className={`block text-sm ${selected ? "font-semibold text-primary" : "text-slate-900"}`}>{option.label}</span>
                <span className={rowHint}>{option.hint}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      {/* A pinch can land between steps. */}
      <SizeRow
        title="Page size"
        what="page"
        hint="Or pinch the page"
        value={pageZoom}
        smaller={[...PAGE_ZOOM_STEPS].reverse().find((z) => z < pageZoom - 0.01)}
        larger={PAGE_ZOOM_STEPS.find((z) => z > pageZoom + 0.01)}
        onChange={reading.setPageZoom}
      />

      <fieldset data-tour="palettes" className="pb-3">
        <legend className={`${rowTitle} pb-1.5 pt-3`}>Page colour</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {MUSHAF_PALETTES.map(({ id, label, hint, swatch: [paper, frame, gem] }) => {
            const selected = id === look.mushafPalette;
            return (
              <label
                key={id}
                title={hint}
                className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-xs font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                  selected ? "border-primary bg-indigo-50 text-primary" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="mushaf-palette"
                  value={id}
                  checked={selected}
                  onChange={() => look.setMushafPalette(id)}
                  className="sr-only"
                  aria-describedby={`palette-${id}`}
                />
                {/* The page in small: paper, frame and the jewel of its border. */}
                <span
                  className="grid h-7 w-7 place-items-center rounded-md border-2"
                  style={{ background: paper, borderColor: frame }}
                  aria-hidden="true"
                >
                  <span className="h-2 w-2 rotate-45" style={{ background: gem }} />
                </span>
                {label}
                <span id={`palette-${id}`} className="sr-only">
                  {hint}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
};

const linkRow =
  "-mx-2 flex min-h-13 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50";

/** What a row that opens something says, and the arrow that shows it does. */
const LinkRowContent = ({ title, hint }: { title: string; hint: string }) => (
  <>
    <span className="min-w-0">
      <span className={rowTitle}>{title}</span>
      <span className={rowHint} aria-hidden="true">
        {hint}
      </span>
    </span>
    <ChevronDownIcon className="shrink-0 -rotate-90 text-slate-400" />
  </>
);

/**
 * Bottom sheet for how the app and the Quran text look. The layout is chosen
 * first and only its own settings show under it, so script, tajweed and
 * translation sit with ayah by ayah, and page colour with the mushaf.
 */
export const TextSettingsSheet = ({ open, onOpenChange, reading, look, onTakeTour, onOpenBackup }: TextSettingsSheetProps) => {
  const version = useAppVersion();
  const asPages = reading.pageLayout !== "list";
  const layouts = [
    { label: "Ayah by ayah", hint: "With translation", pages: false },
    { label: "Mushaf pages", hint: "Arabic, as printed", pages: true },
  ];

  return (
    <Sheet open={open} onClose={() => onOpenChange(false)} name="text">
      <SheetHeader title="Text and appearance" />
      <SheetBody>
        <fieldset data-tour="layouts">
          <legend className="sr-only">Layout</legend>
          <div className="grid grid-cols-2 gap-2">
            {layouts.map(({ label, hint, pages }) => {
              const selected = pages === asPages;
              return (
                <label
                  key={label}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
                    selected ? "border-primary bg-indigo-50 text-primary" : "border-slate-300 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="layout"
                    checked={selected}
                    onChange={() => reading.setPageLayout(pages ? reading.lastMushaf : "list")}
                    className="sr-only"
                  />
                  <LayoutPicture pages={pages} />
                  <span>
                    <span className={`block text-sm font-semibold ${selected ? "" : "text-slate-900"}`}>{label}</span>
                    <span className="block text-xs text-slate-600">{hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-2 divide-y divide-slate-200">
          {asPages ? <MushafSettings reading={reading} look={look} /> : <AyahByAyahSettings reading={reading} />}
        </div>

        <div data-tour="appearance" className="-mx-5 border-y-8 border-slate-100 px-5 py-1">
          <SettingRow title="Appearance" hint="Auto follows your device">
            <div className="flex shrink-0 gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Appearance">
              {APPEARANCES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={look.appearance === id}
                  onClick={() => look.setAppearance(id)}
                  className={`min-h-10 rounded-md px-3 text-sm font-semibold ${
                    look.appearance === id ? "bg-surface text-primary shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>

        <div className="pt-2">
          <button type="button" onClick={onOpenBackup} className={linkRow}>
            <LinkRowContent title="Back up or restore" hint="Your marks, bookmarks and playlists, in a file" />
          </button>
          <button type="button" onClick={onTakeTour} className={linkRow}>
            <LinkRowContent title="Take the tour" hint="Try each feature, step by step" />
          </button>
          {/* Opens in the browser, also from the phone app. */}
          <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer" className={linkRow}>
            <LinkRowContent title="Contact" hint="Questions or ideas for Aziz Ali, who makes this app" />
          </a>
        </div>

        <p className="mt-3 text-center text-xs text-slate-500">Hifz Helper{version && ` · ${version}`}</p>
        <p className="mt-1 text-center text-[11px] text-slate-500">
          Word timings:{" "}
          <a className="underline" href="https://huggingface.co/datasets/quranlab/quran-audio" target="_blank" rel="noopener noreferrer">
            QuranLab
          </a>{" "}
          and{" "}
          <a className="underline" href="https://github.com/cpfair/quran-align" target="_blank" rel="noopener noreferrer">
            quran-align
          </a>
          , CC BY 4.0, adapted
        </p>
      </SheetBody>
    </Sheet>
  );
};

export default TextSettingsSheet;
