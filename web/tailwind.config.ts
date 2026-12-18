import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: ["var(--font-inter-tight)", "var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        body: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        pc: {
          ground: "var(--pc-ground)",
          surface: "var(--pc-surface)",
          sunken: "var(--pc-sunken)",
          line: "var(--pc-line)",
          "line-strong": "var(--pc-line-strong)",
          ink: "var(--pc-ink)",
          "ink-secondary": "var(--pc-ink-secondary)",
          muted: "var(--pc-muted)",
          cobalt: "var(--pc-cobalt)",
          "cobalt-ink": "var(--pc-cobalt-ink)",
          "cobalt-soft": "var(--pc-cobalt-soft)",
          "cobalt-line": "var(--pc-cobalt-line)",
          emerald: "var(--pc-emerald)",
          "emerald-ink": "var(--pc-emerald-ink)",
          "emerald-soft": "var(--pc-emerald-soft)",
          "emerald-line": "var(--pc-emerald-line)",
          vermilion: "var(--pc-vermilion)",
          "vermilion-ink": "var(--pc-vermilion-ink)",
          "vermilion-soft": "var(--pc-vermilion-soft)",
          "vermilion-line": "var(--pc-vermilion-line)",
          amber: "var(--pc-amber)",
          "amber-soft": "var(--pc-amber-soft)",
          "amber-line": "var(--pc-amber-line)",
          blind: "var(--pc-blind)",
          "blind-ink": "var(--pc-blind-ink)",
        },
      },
    },
  },
  plugins: [],
};

export default config;
