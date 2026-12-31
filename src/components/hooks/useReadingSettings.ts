import { findMushafLayout, MUSHAF_LAYOUTS, type MushafLayout, type PageLayout } from "../mushaf/mushafLayouts";
import { MAX_PAGE_ZOOM, MIN_PAGE_ZOOM } from "../mushaf/useMushafZoom";
import { defaultTranslationId, findTranslation, QURAN_SCRIPTS, textVariantFor, type QuranScript } from "../quranText";
import { between, flagSchema, oneOf, translationIdSchema } from "../savedData";
import { useStoredValue } from "./useStoredValue";

const scriptSchema = oneOf(QURAN_SCRIPTS.map(({ id }) => id));
const layoutSchema = oneOf<PageLayout[]>(["list", ...MUSHAF_LAYOUTS.map(({ id }) => id)]);
const mushafSchema = oneOf<MushafLayout[]>(MUSHAF_LAYOUTS.map(({ id }) => id));
const textScaleSchema = between(0.5, 4);
const pageZoomSchema = between(MIN_PAGE_ZOOM, MAX_PAGE_ZOOM);

/** How the Quran text is shown: layout, script, sizes and translation. Saved on this device. */
export const useReadingSettings = () => {
  const [script, setScript] = useStoredValue<QuranScript>("quranScript", scriptSchema, "naskh");
  const [tajweed, setTajweed] = useStoredValue("tajweedColours", flagSchema, false);
  // "list" is one ayah per row; the others print the surah as that mushaf's pages.
  const [pageLayout, storePageLayout] = useStoredValue<PageLayout>("pageLayout", layoutSchema, "list");
  const mushafLayout = findMushafLayout(pageLayout);
  // Which mushaf to open when going back to pages from the list.
  const [lastMushaf, setLastMushaf] = useStoredValue<MushafLayout>("lastMushaf", mushafSchema, MUSHAF_LAYOUTS[0].id);
  const setPageLayout = (layout: PageLayout) => {
    const mushaf = findMushafLayout(layout) ?? mushafLayout;
    if (mushaf) setLastMushaf(mushaf.id);
    storePageLayout(layout);
  };
  const [textScale, setTextScale] = useStoredValue("ayahTextScale", textScaleSchema, 1);
  // Mushaf pages keep their printed lines, so they zoom instead (pinch, or Page size in the Text sheet).
  const [pageZoom, setPageZoom] = useStoredValue("mushafZoom", pageZoomSchema, 1);
  // On from the first launch, so the feature is seen. Null = Arabic only, once
  // the reader turns it off. An id no longer bundled falls back to none.
  const [translationId, setTranslationId] = useStoredValue("translationId", translationIdSchema, defaultTranslationId);

  return {
    script,
    setScript,
    tajweed,
    setTajweed,
    textVariant: textVariantFor(script, tajweed),
    pageLayout,
    setPageLayout,
    lastMushaf,
    /** The mushaf whose pages are shown, or null for ayah by ayah. */
    mushafLayout,
    /** The script on screen: pages have their own. */
    shownScript: mushafLayout?.script ?? script,
    textScale,
    setTextScale,
    pageZoom,
    setPageZoom,
    translation: findTranslation(translationId),
    setTranslationId,
  };
};

export type ReadingSettings = ReturnType<typeof useReadingSettings>;
