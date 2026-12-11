/**
 * The app's colours, light and dark, in one place. tailwind.config.mjs turns
 * each into a CSS variable (`--c-slate-500`), so a class like `text-slate-500`
 * follows the theme without a `dark:` variant anywhere.
 *
 * Lapis and gold, the two pigments of an illuminated mushaf: the indigo accent
 * for actions, gold kept for the ayah markers and the range rules, on
 * neutrals with a faint indigo cast so they sit with the accent. Green and
 * orange appear in Memorize mode alone, for an ayah's status.
 *
 * `slate` is redefined rather than renamed, so every component takes these
 * neutrals without touching its classes.
 *
 * Dark is near-black and neutral, with no blue cast: the accent alone carries
 * colour. It is not the light scale reversed but set by role. `surface` is a card,
 * `slate-100` the recessed ground under it, `slate-50` a hover on a card, and
 * the 500–900 text steps keep at least 4.5:1 on `surface`. In dark the accent
 * is a light indigo, so filled buttons carry dark text (`on-primary`).
 */
export const light = {
  surface: "#FFFFFF",
  primary: "#4F46E5",
  "on-primary": "#FFFFFF",
  slate: {
    50: "#F6F6FA", 100: "#EDEDF4", 200: "#DFDFEB", 300: "#C8C8DA", 400: "#9898B2", 500: "#696985",
    600: "#50506A", 700: "#3B3B53", 800: "#28283D", 900: "#1A1A2E", 950: "#0F0F1D",
  },
  indigo: {
    50: "#EEF2FF", 100: "#E0E7FF", 200: "#C7D2FE", 300: "#A5B4FC", 400: "#818CF8", 500: "#6366F1",
    600: "#4F46E5", 700: "#4338CA", 800: "#3730A3", 900: "#312E81", 950: "#1E1B4B",
  },
  gold: { 50: "#F8F1E0", 300: "#D9BA78", 500: "#B0832A", 700: "#7A5A17" },
  memorized: { 50: "#ECF8F1", 100: "#DDF1E6", 500: "#12905C", 700: "#0B6B43" },
  revise: { 50: "#FFF5EB", 100: "#FFEBD8", 500: "#D9620F", 700: "#A64708" },
  // Only the steps used for surfaces and text; the filled red and green
  // buttons keep Tailwind's own 600/700, which carry white text in both themes.
  red: { 50: "#FEF2F2", 200: "#FECACA", 300: "#FCA5A5", 800: "#991B1B" },
  emerald: { 100: "#D1FAE5", 700: "#047857", 900: "#064E3B" },
};

export const dark = {
  surface: "#161616",
  primary: "#818CF8",
  "on-primary": "#0B0B0B",
  slate: {
    50: "#222222", 100: "#0B0B0B", 200: "#2C2C2C", 300: "#3D3D3D", 400: "#6E6E6E", 500: "#A3A3A3",
    600: "#BBBBBB", 700: "#D0D0D0", 800: "#E3E3E3", 900: "#F1F1F1", 950: "#FAFAFA",
  },
  indigo: {
    50: "#1E1D33", 100: "#28274A", 200: "#36346B", 300: "#4A45A3", 400: "#5D63C8", 500: "#6366F1",
    600: "#818CF8", 700: "#A5B4FC", 800: "#B4C0FD", 900: "#C7D2FE", 950: "#E0E7FF",
  },
  gold: { 50: "#2B2413", 300: "#7D6530", 500: "#C49A45", 700: "#E2C27A" },
  memorized: { 50: "#10281D", 100: "#143424", 500: "#2FB57F", 700: "#6FD8A8" },
  revise: { 50: "#2D1D0F", 100: "#3B2612", 500: "#F0812F", 700: "#FFB27A" },
  red: { 50: "#3A1518", 200: "#6B2228", 300: "#8A2C33", 800: "#FECACA" },
  emerald: { 100: "#0F3A2A", 700: "#34D399", 900: "#A7F3D0" },
};
