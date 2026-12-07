/**
 * Single source of truth for colour. Tailwind reads this file, and the 3D
 * scenes (Phase 2+) import it too, so the UI and the 3D world never drift.
 *
 * Provided by you:  butter, tan
 * Derived by us:    everything else, kept soft and muted.
 */
export const palette = {
  butter: "#FFFCD2", // your reference: walls, page background
  butterSoft: "#FAF4DC", // calmer variant for long pages (Review, History)
  tan: "#CBA484", // your reference: floor, nav, primary buttons
  tanDark: "#B58E6E", // hover / pressed tan
  cream: "#FFFAE6", // cards, inputs, code panels
  sand: "#E8D8BF", // subtle panels, dividers, hover fills
  cocoa: "#8C6B52", // borders, secondary text
  espresso: "#4A3A2E", // primary text (no pure black anywhere)
} as const;

export const accents = {
  analyze: "#A8BBC4", // powder blue
  bugs: "#D4A08F", // clay rose
  repair: "#E0BE7C", // honey
  feature: "#AFBF8E", // sage
  generate: "#C4B0CC", // dusty lilac
  execute: "#9CBFB2", // soft teal
} as const;

export const status = {
  success: "#8FA886",
  warning: "#D4B06A",
  error: "#B8736A",
} as const;

/** Light fills for badges and notices, so dark text always reads on them. */
export const statusSoft = {
  success: "#CFDDC4",
  warning: "#EEDAA6",
  error: "#E8BDB4",
} as const;

export const diffColors = {
  added: "#E6EDD6",
  removed: "#F2DDD4",
} as const;

export type AccentName = keyof typeof accents;
