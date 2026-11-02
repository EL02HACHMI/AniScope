// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { analyzeAnimeEvaluation } from "../src/shared/evaluation";
import { calculateWorthScore } from "../src/shared/worth-score";
import { anime, positiveEvaluationReviews } from "./fixtures";

const { useAPI, api } = vi.hoisted(() => ({
  useAPI: vi.fn(),
  api: vi.fn(),
}));

vi.mock("../src/api", () => ({
  useAPI,
  api,
  ApiError: class ApiError extends Error {
    status: number;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  },
}));

import DetailPage from "../src/pages/DetailPage";

const publicAnime = {
  ...anime,
  publicPath: "/anime/anilist:1",
  episodes: 26,
  episodeMinutes: 24,
};

const clients: QueryClient[] = [];

function renderPage(path = "/anime/anilist:1") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/anime/:id" element={<DetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockAnime(
  options: {
    data?: (Omit<typeof publicAnime, "episodeMinutes" | "episodes"> & {
      episodeMinutes?: number | null;
      episodes?: number | null;
    }) | null;
    error?: Error | null;
    loading?: boolean;
    recommendations?: {
      items: Array<{ anime: typeof publicAnime; reason: string }>;
    };
  } = {},
) {
  useAPI.mockImplementation((path: string) => {
    if (path.endsWith("/recommendations"))
      return {
        data: options.recommendations || { items: [] },
        isLoading: false,
        error: null,
      };
    return {
      data: options.data === undefined ? publicAnime : options.data,
      isLoading: options.loading || false,
      error: options.error || null,
    };
  });
}

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  mockAnime();
  api.mockResolvedValue(analyzeAnimeEvaluation(positiveEvaluationReviews));
  localStorage.clear();
  document.head.innerHTML =
    '<meta name="description" content="Previous description"><link rel="canonical" href="https://aniworth.test/previous">';
  document.title = "Previous title";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  localStorage.clear();
  document.head.innerHTML = "";
  document.title = "";
  for (const client of clients.splice(0)) client.clear();
});

describe("anime detail page", () => {
  it("answers the worth-watching question with sourced scores and citations", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { level: 1, name: anime.title }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Is it worth watching?"),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Watch" }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Worth It Score .* out of 100/),
    ).toHaveTextContent("89.4");
    expect(
      screen.getByRole("heading", { name: "Behind the verdict" }),
    ).toBeInTheDocument();
    expect(screen.getByText("75% data coverage")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "The watch plan" }),
    ).toBeInTheDocument();
    expect(screen.getByText("10h 24m")).toBeInTheDocument();
    expect(screen.getByText("5.2 films")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Three episode checkpoint: 1h 12m"),
    ).toBeInTheDocument();
    expect(screen.getByText("Time to hook")).toBeInTheDocument();
    expect(screen.getByText("4 reviews · 7/7 criteria")).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "AniWorth's take" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Characters").length).toBeGreaterThan(0);
    expect(screen.getByText("Seven criteria. One glance.")).toBeInTheDocument();
    expect(screen.getByText("Why watch")).toBeInTheDocument();
    const reviews = screen.getByText(/See the reviews/).closest("details")!;
    expect(reviews).not.toHaveAttribute("open");
    fireEvent.click(within(reviews).getByText(/See the reviews/));
    expect(
      within(reviews).getByText(
        /The characters are excellent and their relationships/,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "On this page" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Check official catalogues" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Find where to watch/ }),
    ).toHaveAttribute("href", "#watch-section");

    await waitFor(() => {
      expect(document.title).toMatch(
        /^Is .+ worth watching\? .+ \(\d+\/100\) | AniWorth$/,
      );
      expect(
        document
          .querySelector('meta[name="description"]')
          ?.getAttribute("content"),
      ).toContain("Watch");
      expect(
        document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      ).toBe(`${window.location.origin}/anime/anilist:1`);
    });
  });

  it("shows AniWorth's editorial take under the verdict", async () => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    api.mockResolvedValue({
      ...evaluation,
      editorialTake: {
        text: "Believable relationships give the story's twists their weight. We would recommend this for viewers who want a character drama, with the animation and music reinforcing that emotional pull.",
        citedReviewIds: [positiveEvaluationReviews[0].id],
      },
    });
    renderPage();
    expect(await screen.findByText("AniWorth's take")).toBeInTheDocument();
    const take = screen.getByRole("complementary", { name: "AniWorth's take" });
    expect(within(take).getByText(/Believable relationships/)).toBeInTheDocument();
    expect(take.closest(".detail-hero")).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Watch" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Editorial opinion/)).toHaveTextContent(
      "1 cited review",
    );
  });

  it("shows a clearly labelled estimate when the source omits episode duration", async () => {
    mockAnime({ data: { ...publicAnime, episodeMinutes: null } });
    renderPage();
    expect(await screen.findByText("The watch plan")).toBeInTheDocument();
    expect(screen.getByText("10h 24m")).toBeInTheDocument();
    expect(
      screen.getByText(/Estimated from typical TV series runtime/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Runtime unavailable")).not.toBeInTheDocument();
  });

  it("shows the sourced per-episode length when the episode count is missing", async () => {
    mockAnime({
      data: { ...publicAnime, episodes: null, episodeMinutes: 24 },
    });
    renderPage();
    expect(await screen.findByText("The watch plan")).toBeInTheDocument();
    expect(screen.getByText("24m / episode")).toBeInTheDocument();
    expect(screen.getByText("Episode count open")).toBeInTheDocument();
    expect(screen.queryByText("Runtime unavailable")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Episode count and runtime not supplied by the source."),
    ).not.toBeInTheDocument();
  });

  it("shows sourced filler classification instead of a generic no-data state", async () => {
    mockAnime({
      data: {
        ...publicAnime,
        episodeBreakdown: {
          classified: 26,
          filler: 2,
          recap: 1,
          provider: "jikan",
          url: "https://myanimelist.net/anime/1/episode",
        },
      },
    });
    renderPage();
    expect(await screen.findByText("The watch plan")).toBeInTheDocument();
    expect(screen.getByText("2 filler · 1 recap")).toBeInTheDocument();
    expect(screen.queryByText("No data")).not.toBeInTheDocument();
  });

  it("keeps unsupported criteria blank instead of drawing zero scores", async () => {
    mockAnime();
    api.mockResolvedValue(
      analyzeAnimeEvaluation(positiveEvaluationReviews.slice(0, 2)),
    );
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Watch" }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Worth It Score .* out of 100/),
    ).toBeInTheDocument();
    expect(screen.getByText("Not enough data yet")).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Seven criteria. One glance." }),
      ).getAllByText("Not scored"),
    ).toHaveLength(7);
    expect(screen.getByText("2 reviews · 0/7 criteria")).toBeInTheDocument();
  });

  it("keeps the anime page usable when review analysis fails", async () => {
    mockAnime();
    api.mockRejectedValue(new Error("TEST FIXTURE review analysis down"));
    renderPage();
    expect(
      await screen.findByText(/Review analysis is temporarily unavailable/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: anime.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Watch" })).toBeInTheDocument();
    expect(
      screen.getByText("Review evidence is temporarily unavailable"),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Seven criteria. One glance." }),
      ).getAllByText("Not scored"),
    ).toHaveLength(7);
  });

  it("shows a personalized-score prompt when no history is connected", async () => {
    renderPage();
    expect(
      await screen.findByLabelText("Personalized scores"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect" })).toHaveAttribute(
      "href",
      "/passport#connect",
    );
  });

  it("hides the personalized-score prompt once a profile is stored", () => {
    localStorage.setItem(
      "aniscope.personal-profile.v1",
      JSON.stringify({
        source: "anilist",
        username: "tester",
        ratedCount: 3,
        genres: [],
        entries: [],
      }),
    );
    renderPage();
    expect(screen.queryByLabelText("Personalized scores")).not.toBeInTheDocument();
  });

  it("shows a clear missing-anime state with a way back", async () => {
    mockAnime({
      data: null,
      error: new Error("TEST FIXTURE anime is missing"),
    });
    renderPage("/anime/unknown");
    expect(await screen.findByText("Anime unavailable")).toBeInTheDocument();
    expect(
      screen.getByText("TEST FIXTURE anime is missing"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Explore other anime" }),
    ).toHaveAttribute("href", "/discover");
    expect(api).not.toHaveBeenCalled();
  });

  it("shows the branded loading screen before anime data arrives", () => {
    mockAnime({ data: null, loading: true });
    renderPage();
    expect(
      screen.getByRole("status", { name: "Loading your anime" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "AniWorth" })).toHaveAttribute(
      "src",
      expect.stringContaining("aniworth-cat-mark"),
    );
    expect(api).not.toHaveBeenCalled();
  });

  it("keeps the logo visible during calculation and reveals the score as soon as the request resolves", async () => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    let resolveEvaluation!: (value: typeof evaluation) => void;
    api.mockReturnValue(
      new Promise((resolve) => {
        resolveEvaluation = resolve;
      }),
    );
    renderPage();
    expect(
      await screen.findByRole("status", { name: "Calculating your score" }),
    ).toBeVisible();
    expect(
      screen.queryByLabelText(/Worth It Score .* out of 100/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Find where to watch" }),
    ).toBeVisible();
    await act(async () => resolveEvaluation(evaluation));
    expect(
      await screen.findByLabelText(/Worth It Score .* out of 100/),
    ).toBeVisible();
    expect(
      screen.queryByRole("status", { name: "Calculating your score" }),
    ).not.toBeInTheDocument();
  });

  it("renders server supplied vote shares even when detail metadata omits them", async () => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const worth = calculateWorthScore(
      {
        ...anime,
        distribution: [
          { score: 4, count: 500 },
          { score: 10, count: 500 },
        ],
      },
      evaluation,
    );
    mockAnime({ data: { ...publicAnime, distribution: [] } });
    api.mockResolvedValue({ ...evaluation, worth });
    renderPage();
    const chart = await screen.findByRole("img", {
      name: /Rating distribution/,
    });
    expect(chart).toHaveAccessibleName(
      "Rating distribution. 0 to 5: 50%. >5 to <8: 0%. 8 to 10: 50%",
    );
    expect(screen.getAllByText("Highly divided").length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText("How this score works").closest("details"),
    ).not.toHaveAttribute("open");
    expect(screen.getAllByLabelText(/Rating split/).length).toBeGreaterThanOrEqual(1);
  });

  it("answers common questions and exposes FAQ structured data", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Quick answers" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`Is ${anime.title} worth watching?`)),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`^Does ${anime.title} have a satisfying ending\\?$`)),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`^When does ${anime.title} get good\\?$`)),
    ).toBeInTheDocument();
    const faq = document.querySelector("script[data-quick-faq]");
    expect(faq).not.toBeNull();
    expect(faq?.textContent).toContain("FAQPage");
  });

  it("shows a concise empty state for absent distribution and failed artwork", async () => {
    mockAnime({
      data: {
        ...publicAnime,
        poster: "https://example.test/unavailable.webp",
        distribution: [],
      },
    });
    renderPage();
    expect(await screen.findByText("Rating split unavailable")).toBeVisible();
    expect(
      screen.queryByRole("img", { name: /Rating distribution/ }),
    ).not.toBeInTheDocument();
    const image = screen.getAllByRole("img", {
      name: `Artwork for ${anime.title}`,
    })[0];
    fireEvent.error(image);
    expect(
      screen.getByRole("img", {
        name: `Artwork unavailable for ${anime.title}`,
      }),
    ).toBeVisible();
  });
});
