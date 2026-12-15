import type { CSSProperties } from "react";

/** WCAG relative luminance of a #RRGGBB colour. */
export function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between a #RRGGBB colour and white. */
export function contrastWithWhite(hex: string): number {
  return 1.05 / (relativeLuminance(hex) + 0.05);
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const MIN_BRAND_CONTRAST = 4.5;

export function isAccessibleBrandColor(hex: string): boolean {
  return HEX_COLOR.test(hex) && contrastWithWhite(hex) >= MIN_BRAND_CONTRAST;
}

/**
 * Overrides the accent ("teal") palette with a clinic's brand colour by
 * mixing it with white and black. Only accessible colours are applied, so
 * white text on buttons always keeps at least 4.5:1 contrast.
 */
export function brandStyle(brandColor: string | null | undefined): CSSProperties | undefined {
  if (!brandColor || !isAccessibleBrandColor(brandColor)) return undefined;
  const mix = (pct: number, other: "white" | "black") => `color-mix(in oklab, ${brandColor} ${pct}%, ${other})`;
  return {
    "--color-teal-50": mix(7, "white"),
    "--color-teal-100": mix(15, "white"),
    "--color-teal-200": mix(30, "white"),
    "--color-teal-300": mix(48, "white"),
    "--color-teal-400": mix(70, "white"),
    "--color-teal-500": mix(88, "white"),
    "--color-teal-600": brandColor,
    "--color-teal-700": mix(85, "black"),
    "--color-teal-800": mix(70, "black"),
    "--color-teal-900": mix(58, "black"),
  } as CSSProperties;
}
