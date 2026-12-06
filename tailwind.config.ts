import type { Config } from "tailwindcss";
export default {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fdf8ec", 100: "#f9ecc9", 200: "#f2d68e", 300: "#ebbd52", 400: "#e5a72c",
          500: "#d48a15", 600: "#b8690f", 700: "#924c10", 800: "#783d14", 900: "#643314",
        },
        ink: { 50: "#f6f7f9", 100: "#eceef2", 200: "#d5dae2", 300: "#b0b9c8", 400: "#8594a9", 500: "#66768f", 600: "#515f76", 700: "#424d60", 800: "#1e2430", 900: "#11151c", 950: "#0a0c11" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
      boxShadow: { soft: "0 8px 30px -12px rgba(17,21,28,.18)" },
    },
  },
  plugins: [],
} satisfies Config;
