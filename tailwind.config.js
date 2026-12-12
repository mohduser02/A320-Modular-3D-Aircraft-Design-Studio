/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#080B0F",
          900: "#0B0F14",
          850: "#0F141A",
          800: "#131A21",
          750: "#182129",
          700: "#1E2831",
          600: "#2A3642",
          500: "#3A4956",
        },
        line: { DEFAULT: "#222D37", strong: "#31404D" },
        fg: { DEFAULT: "#E3E9EF", muted: "#93A1AF", faint: "#64717E" },
        accent: { DEFAULT: "#4D9DFF", dim: "#2C6DB5", glow: "#8CC2FF" },
        ok: "#59C08A",
        warn: "#E7A94B",
        bad: "#E87373",
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["'IBM Plex Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
