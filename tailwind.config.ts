import type { Config } from "tailwindcss";
import { colors, radius, shadow } from "./lib/design/tokens";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "Apple SD Gothic Neo",
          "Noto Sans KR",
          "sans-serif",
        ],
      },
      colors: {
        ...colors,
        page: "var(--bg-page)",
        card: "var(--bg-card)",
        "card-subtle": "var(--bg-card-subtle)",
        border: "var(--border)",
        "border-strong": "var(--border-strong)",
        primary: "var(--text-primary)",
        secondary: "var(--text-secondary)",
        surface: {
          dark: "#111114",
          card: "#18181D",
        },
        positive: "#10b981",
        negative: "#ef4444",
        info: "#3b82f6",
      },
      borderRadius: radius,
      boxShadow: shadow,
    },
  },
  plugins: [],
};

export default config;
