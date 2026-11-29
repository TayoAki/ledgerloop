import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#1c2321", soft: "#5b6662", faint: "#8a948f" },
        paper: { DEFAULT: "#f7f6f2", card: "#ffffff", line: "#e4e2db", sunk: "#efede7" },
        brand: { DEFAULT: "#1f6f5c", soft: "#e3f0eb", deep: "#155244" },
        amber: { soft: "#fbf0d9", DEFAULT: "#b7791f" },
        rose: { soft: "#fbe9e7", DEFAULT: "#b4443a" },
        sky: { soft: "#e6eff8", DEFAULT: "#2f6690" },
        violet: { soft: "#eeebf8", DEFAULT: "#5b4b9a" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
