/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        vyoma: {
          bg: "#080B14",
          secondary: "#0D1220",
          sidebar: "#0A0F1B",
          card: "#111827",
          elevated: "#172033",
          accent: "#8B5CF6",
          cyan: "#38BDF8",
          highlight: "#A78BFA",
          text: "#F8FAFC",
          subtext: "#94A3B8",
          muted: "#64748B",
          border: "#263248",
          success: "#34D399",
          warning: "#FBBF24",
          error: "#FB7185",
        },
      },
      fontFamily: {
        display: [
          "Sora",
          "Noto Sans Devanagari",
          "Noto Sans Gujarati",
          "Noto Sans Bengali",
          "Noto Sans Tamil",
          "Noto Sans Telugu",
          "sans-serif",
        ],
        heading: [
          "Space Grotesk",
          "Noto Sans Devanagari",
          "Noto Sans Gujarati",
          "Noto Sans Bengali",
          "Noto Sans Tamil",
          "Noto Sans Telugu",
          "sans-serif",
        ],
        sans: [
          "Inter",
          "Noto Sans Devanagari",
          "Noto Sans Gujarati",
          "Noto Sans Bengali",
          "Noto Sans Tamil",
          "Noto Sans Telugu",
          "system-ui",
          "sans-serif",
        ],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        vyoma: "0 12px 40px -12px rgba(8, 11, 20, 0.75)",
        orb: "0 0 60px -10px rgba(139, 92, 246, 0.35), 0 0 90px -20px rgba(56, 189, 248, 0.22)",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
    },
  },
  plugins: [],
};
