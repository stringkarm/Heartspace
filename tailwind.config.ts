import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#302b2a",
        muted: "#766d69",
        rose: "#a65f68",
        blush: "#f1e4e0",
        cream: "#faf7f2",
        paper: "#fffdfa",
        mauve: "#80636c",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      boxShadow: {
        quiet: "0 18px 50px rgba(65, 44, 42, .07)",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
