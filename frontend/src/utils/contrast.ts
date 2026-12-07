import { palette } from "@/theme/tokens";

type RGB = [number, number, number];

const toRgb = (hex: string): RGB => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};
const toHex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const mix = (a: string, b: string, t: number) => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((v, i) => v * (1 - t) + y[i] * t) as RGB);
};

/**
 * Picks readable text for any background (WCAG AA, 4.5:1).
 * First choice is a dark shade tinted with the background's own hue,
 * then plain espresso, then butter for dark backgrounds.
 */
export function inkOn(bg: string): string {
  const candidates = [mix(bg, palette.espresso, 0.82), palette.espresso, palette.butter];
  return candidates.find((c) => contrastRatio(c, bg) >= 4.5) ?? candidates.reduce((best, c) => (contrastRatio(c, bg) > contrastRatio(best, bg) ? c : best));
}
