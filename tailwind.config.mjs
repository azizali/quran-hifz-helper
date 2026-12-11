import plugin from "tailwindcss/plugin";
import { dark, light } from "./src/styles/palette.mjs";

/** "#4F46E5" → "79 70 229", the form `rgb(var(--x) / <alpha-value>)` needs. */
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

/** Every colour of a palette as CSS variables: --c-surface, --c-slate-500, ... */
const variables = (palette) =>
	Object.fromEntries(
		Object.entries(palette).flatMap(([name, value]) =>
			typeof value === "string"
				? [[`--c-${name}`, channels(value)]]
				: Object.entries(value).map(([step, hex]) => [`--c-${name}-${step}`, channels(hex)])
		)
	);

/** The Tailwind colours, each pointing at its variable (see src/styles/palette.mjs). */
const colors = Object.fromEntries(
	Object.entries(light).map(([name, value]) => [
		name,
		typeof value === "string"
			? `rgb(var(--c-${name}) / <alpha-value>)`
			: Object.fromEntries(Object.keys(value).map((step) => [step, `rgb(var(--c-${name}-${step}) / <alpha-value>)`])),
	])
);

/** @type {import('tailwindcss').Config} */
export default {
	content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
	theme: {
		extend: {
			colors: {
				...colors,
				secondary: colors.slate[800],
			},
			fontFamily: {
				sans: ['Roboto', 'system-ui', 'sans-serif'],
			},
		},
	},
	plugins: [
		// Light by default; <html data-theme="dark"> swaps every colour at once.
		plugin(({ addBase }) =>
			addBase({
				":root": { ...variables(light), "color-scheme": "light" },
				':root[data-theme="dark"]': { ...variables(dark), "color-scheme": "dark" },
			})
		),
	],
}
