import type { ThemeConfig } from "antd";

/** Brand brown, from the PE logo (#a96c39) taken a shade deeper so white
 * text on buttons meets WCAG AA contrast (5.0:1; the logo tone is 4.3:1). */
export const BRAND = "#9c6130";
/** Very light tint of the brand, for selected/hover backgrounds. */
export const BRAND_TINT = "#f6ece2";

export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: BRAND,
    colorLink: BRAND,
  },
};

/** Single-hue sequential ramp (light tan → deep brown) for magnitude, e.g.
 * map circles. t is 0..1. */
export function brandShade(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const from = { r: 226, g: 190, b: 150 };
  const to = { r: 110, g: 60, b: 22 };
  const mix = (a: number, b: number) => Math.round(a + (b - a) * c);
  return `rgb(${mix(from.r, to.r)}, ${mix(from.g, to.g)}, ${mix(from.b, to.b)})`;
}
