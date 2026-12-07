import type { Config } from "tailwindcss";
import { colors } from "./lib/design/tokens";

/**
 * 지오메트릭 전체 적용본(demo/geo-full, 머지하지 않음).
 * 뿌리에서 바꾼 것: 모든 둥글기 0, 모든 그림자 없음, 색은 CSS 변수(app/globals.css).
 * 진짜 원이 필요한 곳(점·배지·아이콘 버튼)은 rounded-[999px]를 쓴다.
 */
const flat = "0px";
const noShadow = "0 0 #0000";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    borderRadius: {
      none: flat,
      sm: flat,
      DEFAULT: flat,
      md: flat,
      lg: flat,
      xl: flat,
      "2xl": flat,
      "3xl": flat,
      full: flat,
    },
    boxShadow: {
      none: noShadow,
      sm: noShadow,
      DEFAULT: noShadow,
      md: noShadow,
      lg: noShadow,
      xl: noShadow,
      "2xl": noShadow,
      inner: noShadow,
      subtle: noShadow,
      medium: noShadow,
      strong: noShadow,
      glow: noShadow,
    },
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
        // 글자로 써도 읽히는 주황(밝은 바탕에서는 한 단계 어둡게). 도형·밑줄의 선명한 주황은 shape.orange.
        brand: {
          DEFAULT: "rgb(var(--brand-rgb) / <alpha-value>)",
          light: "#FF8C5A",
          dark: "#E5571E",
          bg: "rgb(var(--brand-rgb) / 0.12)",
        },
        // 오름은 빨강, 내림은 파랑. 바탕에 따라 읽히는 농도로 바뀐다.
        up: {
          DEFAULT: "rgb(var(--up-rgb) / <alpha-value>)",
          bg: "rgb(var(--up-rgb) / 0.1)",
        },
        down: {
          DEFAULT: "rgb(var(--down-rgb) / <alpha-value>)",
          bg: "rgb(var(--down-rgb) / 0.1)",
        },
        shape: {
          orange: "#FF6B35",
          green: "#1FA971",
          yellow: "#FFC531",
          violet: "#7C5CFF",
        },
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
    },
  },
  plugins: [],
};

export default config;
