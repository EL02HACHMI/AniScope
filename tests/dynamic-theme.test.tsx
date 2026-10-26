// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DynamicThemeProvider, useDynamicTheme } from "../src/DynamicThemeProvider";
import { contrastRatio, defaultAnimeTheme, type AnimeTheme, type AnimeThemeResponse } from "../src/shared/anime-theme";
import { api } from "../src/api";

vi.mock("../src/api", () => ({api: vi.fn()}));
const posterA = "https://example.invalid/poster-a.jpg";
const posterB = "https://example.invalid/poster-b.jpg";
const item = {id: "tenrai:1", poster: posterA, publicPath: "/anime/test-fixture-1"};
const path = "/anime/test-fixture-1/theme";
const red: AnimeTheme = {...defaultAnimeTheme, primary: "#f87171", accent: "#ffb3ad"};
const blue: AnimeTheme = {...defaultAnimeTheme, primary: "#93c5fd", accent: "#67e8f9"};
const response = (palette: AnimeTheme, poster = posterA): AnimeThemeResponse => ({
  palette, poster, status: "extracted", version: 1, generatedAt: "2026-10-26T12:00:00Z",
});
const clients: QueryClient[] = [];
function client() {
  const value = new QueryClient({defaultOptions: {queries: {retry: false}}});
  clients.push(value);
  return value;
}
function Probe({outside = false}: {outside?: boolean}) {
  const theme = useDynamicTheme();
  return <span data-testid={outside ? "outside-status" : "theme-status"}>{theme.status}:{theme.palette.accent}</span>;
}
function tree(queryClient: QueryClient, anime: {id: string; poster: string | null; publicPath: string} = item) {
  return <QueryClientProvider client={queryClient}>
    <Probe outside />
    <DynamicThemeProvider anime={anime}>{({themeStyle}) =>
      <article className="cinema-page" style={themeStyle} data-testid="themed-article"><Probe /><button>Watch</button></article>
    }</DynamicThemeProvider>
  </QueryClientProvider>;
}
beforeEach(() => { vi.mocked(api).mockReset(); });
afterEach(() => { cleanup(); clients.forEach((value) => value.clear()); clients.length = 0; });

it("uses the dark purple and cyan fallback immediately without an image or a loading layout", () => {
  render(tree(client(), {...item, poster: null}));
  const article = screen.getByTestId("themed-article");
  expect(article.style.getPropertyValue("--anime-primary")).toBe(defaultAnimeTheme.primary);
  expect(article.style.getPropertyValue("--anime-accent")).toBe(defaultAnimeTheme.accent);
  expect(screen.getByTestId("theme-status")).toHaveTextContent("fallback");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(api).not.toHaveBeenCalled();
});

it("hydrates the matching cached palette and sets all local accessibility variables without leaking to the page", () => {
  const queryClient = client();
  queryClient.setQueryData([path], response(red));
  const documentStyle = document.documentElement.getAttribute("style");
  const bodyStyle = document.body.getAttribute("style");
  render(tree(queryClient));
  const article = screen.getByTestId("themed-article");
  expect(article.style.getPropertyValue("--accent")).toBe(red.accent);
  expect(article.style.getPropertyValue("--anime-accent-text")).toBe(red.accentText);
  expect(article.style.getPropertyValue("--anime-background")).toBe(red.background);
  expect(article.style.getPropertyValue("--muted")).toBe(red.muted);
  expect(screen.getByTestId("theme-status")).toHaveTextContent(`extracted:${red.accent}`);
  expect(screen.getByTestId("outside-status")).toHaveTextContent(`fallback:${defaultAnimeTheme.accent}`);
  expect(document.documentElement.getAttribute("style")).toBe(documentStyle);
  expect(document.body.getAttribute("style")).toBe(bodyStyle);
  expect(api).not.toHaveBeenCalled();
  expect(contrastRatio(red.text, red.background)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(red.muted, red.surface)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(red.accentText, red.accent)).toBeGreaterThanOrEqual(4.5);
});

it("retains an accessible fallback on network failure without exposing a loading or error panel", async () => {
  const queryClient = client();
  vi.mocked(api).mockRejectedValue(new Error("TEST FIXTURE network failure"));
  render(tree(queryClient));
  await waitFor(() => expect(api).toHaveBeenCalledOnce());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.getByTestId("themed-article").style.getPropertyValue("--accent")).toBe(defaultAnimeTheme.accent);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("rejects a response whose colors fail WCAG text contrast", async () => {
  const queryClient = client();
  vi.mocked(api).mockResolvedValue(response({...red, text: red.background}));
  render(tree(queryClient));
  await waitFor(() => expect(api).toHaveBeenCalledOnce());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.getByTestId("themed-article").style.getPropertyValue("--anime-text")).toBe(defaultAnimeTheme.text);
  expect(screen.getByTestId("theme-status")).toHaveTextContent("fallback");
});

it("ignores a stale poster response and aborts its request when the same anime gets a new poster", async () => {
  let finishFirst!: (value: AnimeThemeResponse) => void;
  vi.mocked(api).mockImplementationOnce(() => new Promise<AnimeThemeResponse>((resolve) => {finishFirst = resolve;}));
  vi.mocked(api).mockResolvedValueOnce(response(blue, posterB));
  const queryClient = client();
  const view = render(tree(queryClient));
  await waitFor(() => expect(api).toHaveBeenCalledOnce());
  const firstSignal = vi.mocked(api).mock.calls[0][1]?.signal;
  view.rerender(tree(queryClient, {...item, poster: posterB}));
  await waitFor(() => expect(screen.getByTestId("themed-article").style.getPropertyValue("--accent")).toBe(blue.accent));
  expect(firstSignal?.aborted).toBe(true);
  finishFirst(response(red, posterA));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.getByTestId("themed-article").style.getPropertyValue("--accent")).toBe(blue.accent);
  expect(api).toHaveBeenCalledTimes(2);
});

it("does not reuse a cached palette for a different poster", async () => {
  const queryClient = client();
  queryClient.setQueryData([path], response(red, posterB));
  vi.mocked(api).mockResolvedValue(response(blue, posterA));
  render(tree(queryClient));
  expect(screen.getByTestId("themed-article").style.getPropertyValue("--accent")).toBe(defaultAnimeTheme.accent);
  await waitFor(() => expect(screen.getByTestId("themed-article").style.getPropertyValue("--accent")).toBe(blue.accent));
  expect(api).toHaveBeenCalledOnce();
});
