import {
  createContext,
  useContext,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import {
  animeThemeCSSVariables,
  animeThemeResponseSchema,
  defaultAnimeTheme,
  type AnimeTheme,
  type AnimeThemeResponse,
} from "./shared/anime-theme";
import type { Anime } from "./shared/types";
import "./dynamic-theme.css";

export type DynamicThemeValue = {
  palette: AnimeTheme;
  status: AnimeThemeResponse["status"];
  themeStyle: CSSProperties;
};

/** Map a validated palette to the current detail page's CSS properties. */
export function dynamicThemeStyle(palette: AnimeTheme): CSSProperties {
  return {
    ...animeThemeCSSVariables(palette),
    "--accent": palette.accent,
    "--accent-soft": palette.accent,
    "--surface": palette.surface,
    "--text": palette.text,
    "--muted": palette.muted,
    "--border":
      "color-mix(in srgb, var(--anime-accent) 24%, var(--anime-background))",
    backgroundColor: palette.background,
    color: palette.text,
    colorScheme: "dark",
  } as CSSProperties;
}

const fallback = {
  palette: defaultAnimeTheme,
  status: "fallback" as const,
  themeStyle: dynamicThemeStyle(defaultAnimeTheme),
};
const ThemeContext = createContext<DynamicThemeValue>(fallback);

/** Read the local anime palette, with a safe fallback outside a provider. */
export function useDynamicTheme(): DynamicThemeValue {
  return useContext(ThemeContext);
}

/** Scope poster-derived colors to descendants and accept matching server seeds. */
export function DynamicThemeProvider({
  anime,
  children,
}: {
  anime: Pick<Anime, "id" | "poster" | "publicPath">;
  children: ReactNode | ((theme: DynamicThemeValue) => ReactNode);
}) {
  const queryClient = useQueryClient();
  const publicKey = anime.publicPath?.replace(/^\/anime\//, "") || anime.id;
  const path = `/anime/${publicKey}/theme`;
  const query = useQuery({
    // A changed poster gets a separate request; old responses remain scoped to
    // their original image even when the catalogue identity stays the same.
    queryKey: [path, anime.poster],
    queryFn: ({ signal }) => api<AnimeThemeResponse>(path, { signal }),
    enabled: !!anime.poster,
    initialData: () => {
      const seeded = animeThemeResponseSchema.safeParse(
        queryClient.getQueryData([path]),
      );
      return seeded.success && seeded.data.poster === anime.poster
        ? seeded.data
        : undefined;
    },
    staleTime: (query) =>
      query.state.data?.status === "fallback" ? 5 * 60000 : 30 * 86400000,
    retry: false,
  });
  const current = useMemo(() => {
    const parsed = animeThemeResponseSchema.safeParse(query.data);
    return parsed.success && parsed.data.poster === anime.poster
      ? parsed.data
      : null;
  }, [query.data, anime.poster]);
  const palette = current?.palette || defaultAnimeTheme;
  const status = current?.status || "fallback";
  const value = useMemo<DynamicThemeValue>(
    () => ({
      palette,
      status,
      themeStyle: dynamicThemeStyle(palette),
    }),
    [palette, status],
  );
  return (
    <ThemeContext.Provider value={value}>
      <div
        className="dynamic-anime-theme"
        data-theme-status={status}
        style={value.themeStyle}
      >
        {typeof children === "function" ? children(value) : children}
      </div>
    </ThemeContext.Provider>
  );
}
