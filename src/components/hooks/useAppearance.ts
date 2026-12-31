import { useEffect } from "react";
import { oneOf } from "../savedData";
import { useStoredValue } from "./useStoredValue";

export type Appearance = "system" | "light" | "dark";

/**
 * The colours of a mushaf page: paper, ink and the illumination of its frame.
 * Each is printed in light and dark (see the mushaf palettes in global.css).
 */
export const MUSHAF_PALETTES = [
  { id: "classic", label: "Gold", hint: "Cream paper, gold and lapis, as the Madinah mushaf", swatch: ["#FFFCF3", "#B0832A", "#3730A3"] },
  { id: "green", label: "Green", hint: "As many South Asian mushafs are printed", swatch: ["#FDFDF6", "#2F6B45", "#B0832A"] },
  { id: "blue", label: "Blue", hint: "Blue frame, gold ornament", swatch: ["#FBFCFF", "#24508F", "#B0832A"] },
  { id: "maroon", label: "Maroon", hint: "Deep red frame, as Turkish mushafs", swatch: ["#FFFAFA", "#8A2433", "#B0832A"] },
  { id: "sky", label: "Sky", hint: "Blue-tinted paper, as some Madinah mushafs", swatch: ["#EAF4FA", "#1F6F9C", "#B0832A"] },
  { id: "teal", label: "Teal", hint: "Turquoise frame, gold ornament", swatch: ["#F5FCFB", "#0F766E", "#B0832A"] },
  { id: "rose", label: "Rose", hint: "Rose paper and frame, as pink mushafs", swatch: ["#FFF5F8", "#B03A6B", "#B0832A"] },
  { id: "violet", label: "Violet", hint: "Violet frame, gold ornament", swatch: ["#FBF8FF", "#6B3FA0", "#B0832A"] },
  { id: "sepia", label: "Sepia", hint: "Tan paper and brown frame, softer on the eyes", swatch: ["#F6EAD0", "#6F4A22", "#8A2433"] },
  { id: "plain", label: "Plain", hint: "No ornament: the most room for the words", swatch: ["#FFFFFF", "#C8C8DA", "#C8C8DA"] },
] as const;

export type MushafPalette = (typeof MUSHAF_PALETTES)[number]["id"];

const appearanceSchema = oneOf(["system", "light", "dark"]);
const paletteSchema = oneOf(MUSHAF_PALETTES.map(({ id }) => id));

const THEME_COLOR = { light: "#EDEDF4", dark: "#0B0B0B" };

const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

/** Light or dark, from the setting and, for "system", the device. */
const resolve = (appearance: Appearance): "light" | "dark" =>
  appearance === "system" ? (darkQuery()?.matches ? "dark" : "light") : appearance;

/**
 * The app's appearance and the mushaf page colours, saved and applied to
 * <html> as data-theme and data-mushaf-palette. index.html sets data-theme
 * before the first paint, so a dark app never flashes light.
 */
export const useAppearance = () => {
  const [appearance, setAppearance] = useStoredValue<Appearance>("appearance", appearanceSchema, "system");
  const [mushafPalette, setMushafPalette] = useStoredValue<MushafPalette>("mushafPalette", paletteSchema, "classic");

  useEffect(() => {
    const apply = () => {
      const theme = resolve(appearance);
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
    };
    apply();
    if (appearance !== "system") return;
    const query = darkQuery();
    query?.addEventListener("change", apply);
    return () => query?.removeEventListener("change", apply);
  }, [appearance]);

  useEffect(() => {
    document.documentElement.dataset.mushafPalette = mushafPalette;
  }, [mushafPalette]);

  return { appearance, setAppearance, mushafPalette, setMushafPalette };
};

export type Look = ReturnType<typeof useAppearance>;
