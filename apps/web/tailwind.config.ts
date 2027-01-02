import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";
import animate from "tailwindcss-animate";
// Modèle de boutique « Vague » (kit repris dans kit/src/) : ses jetons de design.
import * as design from "./kit/src/design/tokens.js";

/**
 * Configuration Tailwind. Deux familles de couleurs strictement séparées :
 * - `yc-*` : identité Y-COM (plateforme + dashboard), variables `--yc-*`.
 * - `brand` et les `var(--color-*)` arbitraires : design tokens d'une entreprise,
 *   actifs uniquement sous `SiteShell`/`StoreShell` (voir app/globals.css).
 */
const rgb = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

// Réglages du kit « Vague », ajoutés SANS remplacer ceux de Y-COM : ses arrondis `lg`,
// `md`, `sm` et sa couleur `black` redéfinissaient des classes déjà utilisées par tous
// les sites ; ils ne sont pas repris (les composants du kit gardent ceux de Y-COM).
const role = (nom: string) => `rgb(var(--y-${nom}) / <alpha-value>)`;
const lier = (objet: Record<string, unknown>, prefixe = "") =>
  Object.fromEntries(Object.keys(objet).map((nom) => [nom, `var(--y-${prefixe}${nom})`]));
const hsl = (nom: string) => `hsl(var(--${nom}))`;
const vague = {
  colors: {
    ...Object.fromEntries(Object.keys(design.couleurs).map((nom) => [nom, role(nom)])),
    background: hsl("background"),
    foreground: hsl("foreground"),
    card: { DEFAULT: hsl("card"), foreground: hsl("card-foreground") },
    popover: { DEFAULT: hsl("popover"), foreground: hsl("popover-foreground") },
    primary: { DEFAULT: hsl("primary"), foreground: hsl("primary-foreground") },
    secondary: { DEFAULT: hsl("secondary"), foreground: hsl("secondary-foreground") },
    muted: { DEFAULT: hsl("muted"), foreground: hsl("muted-foreground") },
    accent: { DEFAULT: hsl("accent"), foreground: hsl("accent-foreground") },
    destructive: { DEFAULT: hsl("destructive"), foreground: hsl("destructive-foreground") },
    border: hsl("border"),
    input: hsl("input"),
    ring: hsl("ring"),
    chart: { "1": hsl("chart-1"), "2": hsl("chart-2"), "3": hsl("chart-3"), "4": hsl("chart-4"), "5": hsl("chart-5") },
  },
  boxShadow: Object.fromEntries(design.plans.map((_: unknown, i: number) => [`plan-${i}`, `var(--y-plan-${i})`])),
  transitionDuration: lier(design.durees),
  transitionTimingFunction: lier(design.courbes),
  borderRadius: lier(design.rayons, "rayon-"),
};

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}", "./kit/src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ...vague.colors,
        brand: {
          DEFAULT: "var(--color-brand, #0F766E)",
          foreground: "var(--color-brand-foreground, #ffffff)",
        },
        yc: {
          night: {
            950: rgb("--yc-night-950"),
            900: rgb("--yc-night-900"),
            800: rgb("--yc-night-800"),
            700: rgb("--yc-night-700"),
            600: rgb("--yc-night-600"),
          },
          ivory: { 50: rgb("--yc-ivory-50"), 100: rgb("--yc-ivory-100"), 200: rgb("--yc-ivory-200") },
          ink: { DEFAULT: rgb("--yc-ink"), soft: rgb("--yc-ink-soft") },
          cyan: { DEFAULT: rgb("--yc-cyan"), strong: rgb("--yc-cyan-strong") },
          electric: rgb("--yc-electric"),
          violet: rgb("--yc-violet"),
          success: rgb("--yc-success"),
          warning: rgb("--yc-warning"),
          danger: rgb("--yc-danger"),
          paper: { DEFAULT: rgb("--yc-paper"), deep: rgb("--yc-paper-deep") },
          sand: rgb("--yc-sand"),
          navy: { DEFAULT: rgb("--yc-navy"), ink: rgb("--yc-navy-ink") },
          royal: { DEFAULT: rgb("--yc-royal"), strong: rgb("--yc-royal-strong") },
        },
      },
      fontFamily: {
        display: ["var(--font-yc-display)", "ui-sans-serif", "system-ui", "sans-serif"],
        editorial: ["var(--font-yc-serif)", "Georgia", "Cambria", "serif"],
        ui: ["var(--font-yc-ui)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: { ...vague.borderRadius, yc: "var(--yc-radius)", "yc-sm": "var(--yc-radius-sm)", "yc-lg": "var(--yc-radius-lg)" },
      boxShadow: { ...vague.boxShadow, yc: "var(--yc-shadow-card)", "yc-float": "var(--yc-shadow-float)" },
      transitionDuration: vague.transitionDuration,
      transitionTimingFunction: { ...vague.transitionTimingFunction, yc: "cubic-bezier(0.22, 1, 0.36, 1)" },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: { "accordion-down": "accordion-down 0.2s ease-out", "accordion-up": "accordion-up 0.2s ease-out" },
    },
  },
  plugins: [
    animate,
    // Variables --y-* du kit (clair et sombre) et ses classes de texte (.titre-1…).
    plugin(({ addBase, addComponents }) => {
      addBase({ ":root": design.variables(0), ".dark": design.variables(1) });
      addComponents(design.classesTypo());
    }),
  ],
};

export default config;
