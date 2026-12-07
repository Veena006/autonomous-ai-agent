import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";
import { palette, accents, status, statusSoft, diffColors } from "./src/theme/tokens";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  // Button builds these class names dynamically, so Tailwind cannot see them in the source.
  safelist: ["pixel-btn-primary", "pixel-btn-secondary", "pixel-btn-ghost"],
  theme: {
    extend: {
      colors: {
        ...palette,
        accent: accents,
        status,
        soft: statusSoft,
        diff: diffColors,
      },
      fontFamily: {
        display: ['"Pixelify Sans Variable"', "ui-rounded", "system-ui", "sans-serif"],
        body: ['"Nunito Variable"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono Variable"', "ui-monospace", "monospace"],
      },
      boxShadow: {
        // "Tactile tile" look: a solid lower edge instead of a blurry glow.
        tile: "0 4px 0 0 #8C6B52",
        "tile-sm": "0 2px 0 0 #8C6B52",
        soft: "0 10px 28px -12px rgba(74, 58, 46, 0.22)",
      },
      borderRadius: { "4xl": "2rem" },
    },
  },
  plugins: [
    // Expose every token as a CSS variable (--tan, --cocoa, ...) for the pixel styles.
    plugin(({ addBase }) =>
      addBase({
        ":root": Object.fromEntries(
          Object.entries({ ...palette, ...diffColors }).map(([k, v]) => [`--${k}`, v]),
        ),
      }),
    ),
  ],
} satisfies Config;
