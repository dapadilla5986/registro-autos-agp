import type { Config } from "tailwindcss";

/* Estándar visual AGP (UI-AGP-001, 2026-11-15): el acabado de LoroAPI con el azul AGP.
   Los valores salen de los tokens de :root en src/app/globals.css (los mismos de Cotizaciones).
   - blue  → escala de la marca AGP (500 = --brand, 600 = --brand-strong, 700 = --brand-deep)
   - slate → neutros teñidos de azul marino (900 = --ink, 700 = --fg, 500 = --fg-muted, 400 = --fg-faint)
   - radios y sombras → solo los pasos de LoroAPI (6 / 10 / 14 / 20 / 28). */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "var(--brand)",
          strong: "var(--brand-strong)",
          deep: "var(--brand-deep)",
          tint: "var(--brand-tint)",
          soft: "var(--brand-soft)",
        },
        ink: "var(--ink)",
        fg: { DEFAULT: "var(--fg)", muted: "var(--fg-muted)", faint: "var(--fg-faint)" },
        blue: {
          50: "#eef5ff", 100: "#dbe9fe", 200: "#bcd6fd", 300: "#8fbbfa", 400: "#5b9cf6",
          500: "#1f78f0", 600: "#1746c9", 700: "#12358f", 800: "#0f2c76", 900: "#0d2a66", 950: "#0a1d47",
        },
        slate: {
          50: "#f7f9fd", 100: "#edf2f9", 200: "#dde4ee", 300: "#c3cddc", 400: "#8796ae",
          500: "#5d6f8c", 600: "#4a5b78", 700: "#2d3b52", 800: "#1c2f4f", 900: "#0f2240", 950: "#0a1830",
        },
        // El violeta de la revisión mensual pasa a la marca: un solo azul que actúa.
        indigo: {
          50: "#eef5ff", 100: "#dbe9fe", 200: "#bcd6fd", 300: "#8fbbfa", 400: "#5b9cf6",
          500: "#1f78f0", 600: "#1746c9", 700: "#12358f", 800: "#0f2c76", 900: "#0d2a66", 950: "#0a1d47",
        },
        // Semánticos de LoroAPI en los pasos que usan las vistas
        emerald: { 500: "#12a866", 600: "#079455", 700: "#05603a" },
        red: { 500: "#f04438", 600: "#d92d20", 700: "#b42318" },
        amber: { 500: "#f79009", 700: "#b45309" },
        agp: {
          blue: "#0f2240",
          navy: "#0d2a66",
          accent: "#1f78f0",
          cyan: "#00b4d8",
          light: "#f4f7fb",
          border: "rgba(15, 34, 64, .1)",
          success: "#079455",
          warning: "#f79009",
          danger: "#f04438",
        },
      },
      fontFamily: {
        sans: ["var(--font-nunito)", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["var(--font-baloo)", "ui-rounded", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        DEFAULT: "6px", sm: "6px", md: "10px", lg: "10px", xl: "14px", "2xl": "20px", "3xl": "28px",
      },
      boxShadow: {
        "2xs": "0 1px 2px rgba(15, 34, 64, .05)",
        DEFAULT: "0 2px 8px rgba(15, 34, 64, .05), 0 1px 2px rgba(15, 34, 64, .04)",
        sm: "0 2px 8px rgba(15, 34, 64, .05), 0 1px 2px rgba(15, 34, 64, .04)",
        md: "0 8px 24px rgba(15, 34, 64, .07), 0 2px 6px rgba(15, 34, 64, .04)",
        lg: "0 8px 24px rgba(15, 34, 64, .07), 0 2px 6px rgba(15, 34, 64, .04)",
        xl: "0 24px 60px rgba(15, 34, 64, .11), 0 6px 18px rgba(15, 34, 64, .06)",
        "2xl": "0 24px 60px rgba(15, 34, 64, .11), 0 6px 18px rgba(15, 34, 64, .06)",
        inner: "inset 0 2px 4px rgba(15, 34, 64, .06)",
      },
    },
  },
  plugins: [],
};
export default config;
