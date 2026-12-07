export const colors = {
  brand: {
    DEFAULT: "#FF6B35",
    light: "#FF8C5A",
    dark: "#E5571E",
    bg: "rgba(255, 107, 53, 0.1)",
  },
  // 시안 A: 밝은 유리 위에서 읽히도록 조금 짙게. 값은 globals.css 의 --up-rgb / --down-rgb
  up: {
    DEFAULT: "rgb(var(--up-rgb) / <alpha-value>)",
    bg: "rgb(var(--up-rgb) / 0.1)",
  },
  down: {
    DEFAULT: "rgb(var(--down-rgb) / <alpha-value>)",
    bg: "rgb(var(--down-rgb) / 0.1)",
  },
  neutral: {
    50: "#FAFBFC",
    100: "#F2F4F6",
    200: "#E5E8EB",
    300: "#D1D6DB",
    400: "#B0B8C1",
    500: "#8B95A1",
    600: "#6B7684",
    700: "#4E5968",
    800: "#33343C",
    900: "#19191F",
  },
  success: "#06C167",
  warning: "#FFBB00",
  info: "#3182F6",
};

export const typography = {
  display: { size: "40px", weight: 700, lineHeight: "1.2" },
  title1: { size: "28px", weight: 700, lineHeight: "1.3" },
  title2: { size: "22px", weight: 700, lineHeight: "1.3" },
  title3: { size: "18px", weight: 600, lineHeight: "1.4" },
  body: { size: "16px", weight: 400, lineHeight: "1.5" },
  bodySm: { size: "14px", weight: 400, lineHeight: "1.5" },
  caption: { size: "12px", weight: 400, lineHeight: "1.4" },
};

export const radius = {
  sm: "10px",
  md: "14px",
  lg: "18px",
  xl: "22px",
  "2xl": "28px",
  "3xl": "32px",
};

export const shadow = {
  subtle: "var(--glass-shadow), var(--glass-sheen)",
  medium: "var(--glass-shadow-lg), var(--glass-sheen)",
  strong: "var(--glass-shadow-lg), var(--glass-sheen)",
  glow: "0 0 0 1px rgba(255, 107, 53, 0.35), 0 12px 40px -12px rgba(255, 107, 53, 0.45)",
};
