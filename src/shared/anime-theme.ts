import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);
type ThemeColors = {
  primary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  accentText: string;
};

/** Convert an sRGB hex color into WCAG relative luminance. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

/** WCAG contrast, with 4.5:1 required for ordinary text. */
export function contrastRatio(foreground: string, background: string): number {
  if (
    !hexColor.safeParse(foreground).success ||
    !hexColor.safeParse(background).success
  )
    return 0;
  const first = luminance(foreground),
    second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** Check each text role against every reading surface in the palette. */
export function themeHasContrast(palette: ThemeColors): boolean {
  return (
    [palette.background, palette.surface].every((background) =>
      [palette.text, palette.muted, palette.primary, palette.accent].every(
        (foreground) => contrastRatio(foreground, background) >= 4.5,
      ),
    ) && contrastRatio(palette.accentText, palette.accent) >= 4.5
  );
}

export const animeThemeSchema = z
  .object({
    primary: hexColor,
    accent: hexColor,
    background: hexColor,
    surface: hexColor,
    text: hexColor,
    muted: hexColor,
    accentText: hexColor,
  })
  .strict()
  .refine(
    themeHasContrast,
    "Theme colors do not meet text contrast requirements.",
  );
export type AnimeTheme = z.infer<typeof animeThemeSchema>;

export const defaultAnimeTheme: AnimeTheme = {
  primary: "#a78bfa",
  accent: "#22d3ee",
  background: "#181818",
  surface: "#1f1f1f",
  text: "#f9fafb",
  muted: "#b0b0bb",
  accentText: "#181818",
};

export const animeThemeResponseSchema = z
  .object({
    status: z.enum(["extracted", "fallback"]),
    palette: animeThemeSchema,
    poster: z.string().url().nullable(),
    version: z.literal(1),
    generatedAt: z.string().datetime(),
  })
  .strict();
export type AnimeThemeResponse = z.infer<typeof animeThemeResponseSchema>;

/** Validate a palette before exposing its values as scoped CSS properties. */
export function animeThemeCSSVariables(
  palette: AnimeTheme,
): Record<string, string> {
  const safe = animeThemeSchema.parse(palette);
  return {
    "--anime-primary": safe.primary,
    "--anime-accent": safe.accent,
    "--anime-background": safe.background,
    "--anime-surface": safe.surface,
    "--anime-text": safe.text,
    "--anime-muted": safe.muted,
    "--anime-accent-text": safe.accentText,
  };
}
