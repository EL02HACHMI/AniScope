// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { anime, positiveEvaluationReviews } from "./fixtures";
import { analyzeAnimeEvaluation } from "../src/shared/evaluation";
import { calculateWorthScore } from "../src/shared/worth-score";

const { api, useAPI } = vi.hoisted(() => ({
  api: vi.fn(),
  useAPI: vi.fn(),
}));

vi.mock("../src/api", () => ({
  api,
  useAPI,
  ApiError: class ApiError extends Error {
    status = 500;
    constructor(message: string) {
      super(message);
    }
  },
}));

import ComparePage from "../src/pages/ComparePage";
import { comparisonMetrics } from "../src/compare/ComparisonGraphics";

const contenderA = { ...anime, title: "TEST FIXTURE Alpha", publicPath: "/anime/alpha-1", episodes: 12, episodeMinutes: null, poster: "https://example.invalid/a.jpg", posterSmall: "https://example.invalid/a-small.jpg" };
const contenderB = { ...anime, id: "anilist:2", title: "TEST FIXTURE Beta", publicPath: "/anime/beta-2", episodes: 24, episodeMinutes: 24, poster: "https://example.invalid/b.jpg" };

function evaluation() {
  const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
  return { ...base, worth: calculateWorthScore(anime, base) };
}

function routeData() {
  const a = evaluation();
  const b = evaluation();
  a.criteria[0]!.score = null;
  a.criteria[1]!.score = 0;
  api.mockImplementation(async (path: string) => {
    if (path.startsWith("/search?")) return { items: [contenderA, contenderB] };
    if (path === "/anime/alpha-1") return contenderA;
    if (path === "/anime/beta-2") return contenderB;
    if (path === "/anime/alpha-1/evaluation") return a;
    if (path === "/anime/beta-2/evaluation") return b;
    throw new Error("Unexpected fixture path: " + path);
  });
  return { a, b };
}

function Location() {
  const location = useLocation();
  return <output aria-label="Test location">{location.pathname}{location.search}</output>;
}

function renderCompare(path = "/compare") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="/compare/:matchup?" element={<ComparePage />} /></Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.mockReset();
  useAPI.mockReturnValue({ data: undefined });
});

afterEach(cleanup);

describe("anime vs anime comparator", () => {
  it("renders an empty state until two titles are picked", () => {
    renderCompare();
    expect(
      screen.getByRole("heading", { name: "Anime vs anime" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/select two anime above/i),
    ).toBeInTheDocument();
    expect(screen.getByText("vs")).toBeInTheDocument();
  });

  it("links catalogue duels with both supplied posters", () => {
    useAPI.mockReturnValue({
      data: {
        items: [
          {
            a: { slug: "a", title: "Alpha", poster: contenderA.poster },
            b: { slug: "b", title: "Beta", poster: contenderB.poster },
            genres: ["Action", "Drama"],
            path: "/compare/a-vs-b",
          },
        ],
      },
    });
    renderCompare();
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/compare/a-vs-b");
    expect(link.textContent).toContain("Alpha");
    expect(link.textContent).toContain("Beta");
    expect(screen.getByText("Action · Drama")).toBeInTheDocument();
    expect([...link.querySelectorAll("img")].map((image) => image.src)).toEqual([contenderA.poster, contenderB.poster]);
  });

  it("keeps missing radar axes open, shows a real zero and exposes source evidence", async () => {
    const { a, b } = routeData();
    const { container } = renderCompare("/compare/alpha-1-vs-beta-2");
    await screen.findByRole("heading", { name: "Their strengths, mapped." });
    expect(container.querySelector(".radar-series.side-a .radar-area")).toBeNull();
    expect(container.querySelectorAll(".radar-series.side-a .radar-point")).toHaveLength(6);
    expect(container.querySelector(".radar-series.side-b .radar-area")).not.toBeNull();
    const characters = screen.getByRole("heading", { name: "Characters", level: 3 }).closest("article")!;
    expect(within(characters).getByText("Round undecided")).toBeInTheDocument();
    expect(within(characters).getByRole("img", { name: `${contenderA.title}: Not scored` })).toBeInTheDocument();
    const story = screen.getByRole("heading", { name: "Story", level: 3 }).closest("article")!;
    expect(within(story).getByRole("img", { name: `${contenderA.title}: 0/10` })).toBeInTheDocument();
    fireEvent.click(within(characters).getByText("Why this round?"));
    expect(characters.querySelector("details")).toHaveAttribute("open");
    expect(within(characters).getAllByRole("link", { name: /Read the source/ })[0]).toHaveAttribute("href", a.criteria[0]!.evidence[0]!.url);
    fireEvent.click(screen.getByText("Read the exact values"));
    const table = screen.getByRole("table");
    expect(within(table).getByText("Not scored")).toBeVisible();
    expect(within(table).getByText("0/10")).toBeVisible();
    const missing = comparisonMetrics(a, b).filter((metric) => metric.a === null || metric.b === null).length;
    expect(screen.getByRole("img", { name: new RegExp(`${missing} unavailable`) })).toBeInTheDocument();
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", expect.stringContaining("/compare/alpha-1-vs-beta-2"));
    expect(container.querySelector(".fighter-poster")).toHaveAttribute("href", "/anime/alpha-1");
  });

  it("compares time on one scale and labels the estimated runtime", async () => {
    routeData();
    const { container } = renderCompare("/compare?a=alpha-1&b=beta-2");
    await screen.findByRole("heading", { name: "How big is the commitment?" });
    expect(screen.getByRole("img", { name: `${contenderA.title}: 4h 48m, estimated` })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: `${contenderB.title}: 9h 36m` })).toBeInTheDocument();
    expect([...container.querySelectorAll(".timeline-value")].map((bar) => bar.getAttribute("width"))).toEqual(["140", "280"]);
    expect(screen.getAllByText("Estimated runtime")).toHaveLength(1);
  });

  it("selects both contenders with the keyboard and navigates to their public comparison", async () => {
    routeData();
    renderCompare();
    const first = screen.getByRole("combobox", { name: "Contender A" });
    fireEvent.focus(first);
    fireEvent.change(first, { target: { value: "fixture" } });
    const options = await screen.findAllByRole("option");
    expect(options[0]!.querySelector("img")).toHaveAttribute("src", contenderA.posterSmall);
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(first).toHaveAttribute("aria-activedescendant", options[0]!.id);
    fireEvent.keyDown(first, { key: "Enter" });
    expect(screen.getByLabelText("Test location")).toHaveTextContent("/compare?a=alpha-1");
    expect(first).toHaveAttribute("aria-expanded", "false");
    const second = screen.getByRole("combobox", { name: "Contender B" });
    fireEvent.focus(second);
    fireEvent.change(second, { target: { value: "fixture" } });
    await screen.findAllByRole("option");
    fireEvent.keyDown(second, { key: "ArrowUp" });
    fireEvent.keyDown(second, { key: "Enter" });
    expect(screen.getByLabelText("Test location")).toHaveTextContent("/compare/alpha-1-vs-beta-2");
    await screen.findByRole("heading", { name: "Their strengths, mapped." });
  });

  it("offers a retry for a failed evaluation while keeping artwork and runtime available", async () => {
    routeData();
    const original = api.getMockImplementation()!;
    let failing = true;
    api.mockImplementation((path: string) => path === "/anime/beta-2/evaluation" && failing
      ? Promise.reject(new Error("TEST FIXTURE unavailable")) : original(path));
    renderCompare("/compare/alpha-1-vs-beta-2");
    expect(await screen.findByRole("alert")).toHaveTextContent("evaluation for contender B");
    expect(screen.getByRole("heading", { name: "How big is the commitment?" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Round results" })).not.toBeInTheDocument();
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry evaluation" }));
    await screen.findByRole("heading", { name: "Their strengths, mapped." });
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("shows a catalogue failure instead of an endless loader", async () => {
    api.mockRejectedValue(new Error("TEST FIXTURE unavailable"));
    renderCompare("/compare/alpha-1-vs-beta-2");
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load either contender.");
    expect(screen.queryByRole("status", { name: "Preparing the battle" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
