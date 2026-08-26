/**
 * Colours live as RGB channel triplets in src/site.css so that Tailwind's
 * opacity modifiers (bg-flame/20, ring-navy/15, …) keep working.
 */
const withAlpha = (variable) => `rgb(var(${variable}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
	theme: {
		extend: {
			colors: {
				canvas: withAlpha('--canvas'),
				surface: withAlpha('--surface'),
				ink: {
					DEFAULT: withAlpha('--ink'),
					soft: withAlpha('--ink-soft'),
					faint: withAlpha('--ink-faint'),
				},
				rule: {
					DEFAULT: withAlpha('--rule'),
					strong: withAlpha('--rule-strong'),
				},
				navy: {
					DEFAULT: withAlpha('--navy'),
					deep: withAlpha('--navy-deep'),
					soft: withAlpha('--navy-soft'),
				},
				flame: {
					DEFAULT: withAlpha('--flame'),
					deep: withAlpha('--flame-deep'),
					soft: withAlpha('--flame-soft'),
				},
			},
			fontFamily: {
				display: ['"Bricolage Grotesque"', 'Georgia', 'serif'],
				sans: ['"Instrument Sans"', 'Helvetica Neue', 'Arial', 'sans-serif'],
				mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
			},
			letterSpacing: {
				label: '0.14em',
			},
			boxShadow: {
				plate: '0 1px 2px rgba(20, 22, 26, 0.04), 0 12px 32px -16px rgba(20, 22, 26, 0.18)',
				flame: '0 2px 4px rgba(228, 98, 42, 0.08), 0 18px 40px -20px rgba(228, 98, 42, 0.45)',
			},
			maxWidth: {
				reading: '68ch',
			},
		},
	},
	plugins: [],
}
