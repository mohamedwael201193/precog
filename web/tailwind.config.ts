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
        display: [
          "var(--font-grotesk)",
          "var(--font-inter)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        sans: [
          "var(--font-inter)",
          "var(--font-grotesk)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        body: [
          "var(--font-inter)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "var(--font-jetbrains-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      borderRadius: {
        DEFAULT: "8px",
        card: "8px",
        ctl: "8px",
      },
      boxShadow: {
        subtle: "var(--shadow-subtle)",
        signal: "var(--shadow-card-signal)",
      },
      colors: {
        pc: {
          paper: "var(--color-paper)",
          vellum: "var(--color-vellum)",
          obsidian: "var(--color-obsidian)",
          carbon: "var(--color-carbon)",
          ink: "var(--color-ink)",
          slate900: "var(--color-slate-900)",
          slate700: "var(--color-slate-700)",
          slate600: "var(--color-slate-600)",
          hairline: "var(--color-hairline)",
          frost: "var(--color-frost)",
          cloud: "var(--color-cloud)",
          signal: "var(--color-signal)",
          "signal-deep": "var(--color-signal-deep)",
          "signal-soft": "var(--color-signal-soft)",
          "signal-line": "var(--color-signal-line)",
          pass: "var(--pc-pass)",
          "pass-bg": "var(--pc-pass-bg)",
          "pass-line": "var(--pc-pass-line)",
          fail: "var(--pc-fail)",
          "fail-bg": "var(--pc-fail-bg)",
          "fail-line": "var(--pc-fail-line)",
        },
      },
    },
  },
  plugins: [],
};

export default config;
