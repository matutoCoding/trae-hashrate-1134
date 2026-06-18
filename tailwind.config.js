/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        brand: {
          50: "#E8F0FE",
          100: "#C7D8FB",
          200: "#95B5F7",
          300: "#6391F3",
          400: "#3E6EEF",
          500: "#0A2463",
          600: "#092059",
          700: "#071A4A",
          800: "#06143B",
          900: "#040E2C",
        },
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Consolas", "monospace"],
        sans: ["PingFang SC", "Microsoft YaHei", "system-ui", "sans-serif"],
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};
