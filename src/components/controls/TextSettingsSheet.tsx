import { useAppVersion } from "../../_main/appVersion";
import ChevronDownIcon from "../icons/ChevronDownIcon";
import { Sheet, SheetBody, SheetHeader, SheetSectionLabel, sheetSecondaryButton } from "../ui/Sheet";
import { QURAN_SCRIPTS, TAJWEED_LEGEND, TRANSLATIONS, type Translation } from "../quranText";
import { MUSHAF_LAYOUTS, type PageLayout } from "../mushaf/mushafLayouts";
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

/** Tajweed colours, kept with the one script that has them. Turning them on chooses that script. */
const TajweedSwitch = ({ on, scriptChosen, onChange }: { on: boolean; scriptChosen: boolean; onChange: (on: boolean) => void }) => (
  <div className="mx-3 border-t border-slate-200 py-2">
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-semibold text-slate-900">Tajweed colours</span>
        <span className="block text-xs text-slate-500">
          {scriptChosen ? "Colours letters by their tajweed rule" : "Only in Uthmani; turning them on switches to it"}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-primary"
      />
    </label>
    {on && (
      <ul className="mb-1 mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-700">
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

/** Bottom sheet for how the Quran text looks: size, script, tajweed colours and translation. */
export const TextSettingsSheet = ({
  open,
  onOpenChange,
  reading,
  look,
  onTakeTour,
  onOpenBackup,
}: TextSettingsSheetProps) => {
  const { pageLayout, script, tajweed, textScale, pageZoom, translation: chosenTranslation } = reading;
  const { appearance, mushafPalette } = look;
  const version = useAppVersion();
  const asPages = pageLayout !== "list";
  const layoutOptions: { id: PageLayout; label: string; hint: string }[] = [
    { id: "list", label: "Ayah by ayah", hint: "One ayah per row, with translation" },
    ...MUSHAF_LAYOUTS.map((l) => ({ ...l, hint: `Arabic only · ${l.hint}` })),
  ];
  // Text size in the list; in the mushaf, the page itself grows (a pinch can land between steps).
  const size = asPages
    ? {
        title: "Page size",
        hint: "or pinch the page",
        percent: Math.round(pageZoom * 100),
        isDefault: pageZoom === 1,
        smaller: [...PAGE_ZOOM_STEPS].reverse().find((z) => z < pageZoom - 0.01),
        larger: PAGE_ZOOM_STEPS.find((z) => z > pageZoom + 0.01),
        set: reading.setPageZoom,
      }
    : (() => {
        const i = nearestScaleIndex(textScale);
        return {
          title: "Text size",
          hint: "",
          percent: Math.round(TEXT_SCALES[i] * 100),
          isDefault: i === 1,
          smaller: TEXT_SCALES[i - 1],
          larger: TEXT_SCALES[i + 1],
          set: reading.setTextScale,
        };
      })();
  const sizeButton =
    "grid h-11 w-12 place-items-center bg-slate-50 font-semibold text-slate-700 hover:bg-indigo-50 hover:text-primary disabled:text-slate-300 disabled:hover:bg-slate-50";

  return (
    <Sheet open={open} onClose={() => onOpenChange(false)}>
      <SheetHeader title="Text and appearance" />
      <SheetBody>
          <div className="mb-5 flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold text-slate-900">{size.title}</span>
              <span className="block text-xs tabular-nums text-slate-500">
                {size.percent}%{size.hint && ` · ${size.hint}`}
                {!size.isDefault && (
                  <button
                    type="button"
                    onClick={() => size.set(1)}
                    className="ml-2 font-semibold text-primary"
                  >
                    Reset
                  </button>
                )}
              </span>
            </span>
            <div className="flex overflow-hidden rounded-lg border border-slate-200" role="group" aria-label={size.title}>
              <button
                type="button"
                className={`${sizeButton} text-sm`}
                aria-label={asPages ? "Smaller page" : "Smaller text"}
                disabled={size.smaller === undefined}
                onClick={() => size.smaller !== undefined && size.set(size.smaller)}
              >
                A−
              </button>
              <button
                type="button"
                className={`${sizeButton} border-l border-slate-200 text-lg`}
                aria-label={asPages ? "Larger page" : "Larger text"}
                disabled={size.larger === undefined}
                onClick={() => size.larger !== undefined && size.set(size.larger)}
              >
                A+
              </button>
            </div>
          </div>

          <div className="mb-5 flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold text-slate-900">Appearance</span>
              <span className="block text-xs text-slate-500">Auto follows your device</span>
            </span>
            <div className="flex shrink-0 gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="Appearance">
              {APPEARANCES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={appearance === id}
                  onClick={() => look.setAppearance(id)}
                  className={`min-h-10 rounded-md px-3 text-sm font-semibold ${
                    appearance === id ? "bg-surface text-primary shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <fieldset className="mb-5">
            <legend className="contents">
              <SheetSectionLabel>Layout</SheetSectionLabel>
            </legend>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              {layoutOptions.map((option) => {
                const selected = option.id === pageLayout;
                return (
                  <label
                    key={option.id}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 border-b border-slate-100 px-3 py-1.5 last:border-b-0 ${
                      selected ? "bg-indigo-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="page-layout"
                      value={option.id}
                      checked={selected}
                      onChange={() => reading.setPageLayout(option.id)}
                      className="accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-900">{option.label}</span>
                      <span className="block truncate text-xs text-slate-500">{option.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {asPages && (
            <fieldset className="mb-5">
              <legend className="contents">
                <SheetSectionLabel>Page colour</SheetSectionLabel>
              </legend>
              <div className="grid grid-cols-5 gap-1.5">
                {MUSHAF_PALETTES.map(({ id, label, hint, swatch: [paper, frame, gem] }) => {
                  const selected = id === mushafPalette;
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
          )}

          {/* On pages the translation is not lost, only not shown: say so where it is set. */}
          {asPages && (
            <section className="border-t border-slate-200 pt-4" aria-labelledby="translation-off">
              <div className="flex items-center justify-between gap-3">
                <span id="translation-off" className="text-sm font-semibold text-slate-900">
                  Translation
                </span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Not shown on pages
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Mushaf pages show only the Arabic, line for line as printed, in that mushaf's own script.
                {chosenTranslation
                  ? ` Your translation, ${chosenTranslation.language}: ${chosenTranslation.name}, shows in Ayah by ayah.`
                  : " Translation, script and tajweed colours are set in Ayah by ayah."}
              </p>
              <button
                type="button"
                onClick={() => reading.setPageLayout("list")}
                className={`${sheetSecondaryButton} mt-3 w-full`}
              >
                {chosenTranslation ? "Switch to Ayah by ayah to read it" : "Switch to Ayah by ayah"}
              </button>
            </section>
          )}

          {!asPages && (
            <>
          <fieldset>
            <legend className="contents">
              <SheetSectionLabel>Script</SheetSectionLabel>
            </legend>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              {QURAN_SCRIPTS.map((option) => {
                const selected = option.id === script;
                return (
                  <div
                    key={option.id}
                    className={`border-b border-slate-100 last:border-b-0 ${selected ? "bg-indigo-50" : "hover:bg-slate-50"}`}
                  >
                  <label className="flex cursor-pointer flex-col gap-1 px-3 py-2">
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="quran-script"
                        value={option.id}
                        checked={selected}
                        onChange={() => reading.setScript(option.id)}
                        className="accent-primary"
                      />
                      <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                      <span className="truncate text-xs text-slate-500">{option.hint}</span>
                    </span>
                    <span className="ayat-arabic text-slate-900" data-script={option.id} lang="ar">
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
            </div>
          </fieldset>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <label htmlFor="translation" className="flex flex-col gap-2">
              <span>
                <span className="block text-sm font-semibold text-slate-900">Translation</span>
                <span className="block text-xs text-slate-500">Shown under each ayah</span>
              </span>
              <span className="relative flex items-center">
                <select
                  id="translation"
                  className={selectFieldClass}
                  value={chosenTranslation?.id ?? ""}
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
            </label>
          </div>
            </>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span>
              <span className="block text-sm font-semibold text-slate-900">Backup</span>
              <span className="block text-xs text-slate-500">Your marks, bookmarks and playlists, in a file</span>
            </span>
            <button type="button" onClick={onOpenBackup} className={`${sheetSecondaryButton} shrink-0 text-sm`}>
              Back up or restore
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span>
              <span className="block text-sm font-semibold text-slate-900">New here?</span>
              <span className="block text-xs text-slate-500">See what each button does</span>
            </span>
            <button type="button" onClick={onTakeTour} className={`${sheetSecondaryButton} shrink-0 text-sm`}>
              Take the tour
            </button>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <span>
              <span className="block text-sm font-semibold text-slate-900">Questions or ideas?</span>
              <span className="block text-xs text-slate-500">Write to Aziz Ali, who makes this app</span>
            </span>
            {/* Opens in the browser, also from the phone app. */}
            <a
              href={CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${sheetSecondaryButton} shrink-0 text-sm`}
            >
              Contact
            </a>
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">Hifz Helper{version && ` · ${version}`}</p>
      </SheetBody>
    </Sheet>
  );
};

export default TextSettingsSheet;
