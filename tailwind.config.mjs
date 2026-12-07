/**
 * Lapis and gold, the two pigments of an illuminated mushaf: the indigo accent
 * for actions, gold kept for the ayah markers and the range rules (see
 * global.css), on neutrals with a faint indigo cast so they sit with the accent.
 * Green and orange appear in Memorize mode alone, for an ayah's status.
 *
 * `slate` is redefined rather than renamed, so every component takes these
 * neutrals without touching its classes. `indigo` is Tailwind's own.
 */
const ink = {
	50: '#F6F6FA',
	100: '#EDEDF4',
	200: '#DFDFEB',
	300: '#C8C8DA',
	400: '#9898B2',
	500: '#696985',
	600: '#50506A',
	700: '#3B3B53',
	800: '#28283D',
	900: '#1A1A2E',
	950: '#0F0F1D',
};

/** @type {import('tailwindcss').Config} */
export default {
	content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
	theme: {
		extend: {
			colors: {
				primary: '#4f46e5',
				secondary: ink[800],
				slate: ink,
				gold: {
					50: '#F8F1E0',
					300: '#D9BA78',
					500: '#B0832A',
					700: '#7A5A17',
				},
				// Memorize mode only: what has been learned (green) and what needs
				// another pass (orange, kept clear of the gold of the range).
				memorized: { 50: '#ECF8F1', 100: '#DDF1E6', 500: '#12905C', 700: '#0B6B43' },
				revise: { 50: '#FFF5EB', 100: '#FFEBD8', 500: '#D9620F', 700: '#A64708' },
			},
			fontFamily: {
				sans: ['Roboto', 'system-ui', 'sans-serif'],
			},
		},
	},
	plugins: [],
}
