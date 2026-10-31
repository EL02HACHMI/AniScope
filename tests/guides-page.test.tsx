// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import GuidesPage from "../src/pages/GuidesPage";
import { guideCardMeta, guides } from "../src/shared/guides";

vi.mock("../src/pages/GuideArtwork", () => ({ GuideArtwork: () => null }));
afterEach(cleanup);

function renderPage() {
  return render(<MemoryRouter><GuidesPage /></MemoryRouter>);
}

function archive() {
  return screen.getByRole("region", { name: "Explore by category." });
}

function uniqueGuideRoutes() {
  return new Set(
    Array.from(document.querySelectorAll<HTMLAnchorElement>(".guides-shelf-card")).map(
      (link) => link.getAttribute("href"),
    ),
  );
}

describe("guide archive", () => {
  it("renders every guide across horizontal category rails and a featured route", () => {
    renderPage();
    expect(uniqueGuideRoutes().size).toBe(46);
    expect(screen.getByRole("region", { name: "Drama" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Featured guide:/ })).toHaveAttribute("href", "/guides/anime-like-frieren");
    expect(screen.getByRole("status")).toHaveTextContent("46 guides across 14 categories");
  });

  it("searches anime titles including names with colons", () => {
    renderPage();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search guides" }), { target: { value: "Cyberpunk: Edgerunners" } });
    expect(within(archive()).getAllByRole("listitem")).toHaveLength(1);
    expect(within(archive()).getByRole("link", { name: /Anime like Cyberpunk: Edgerunners:/ })).toHaveAttribute("href", "/guides/anime-like-cyberpunk-edgerunners");
  });

  it("groups Drama guides and can reset an empty search", () => {
    renderPage();
    const expected = guides.filter((guide) => guideCardMeta(guide).genres.includes("Drama"));
    expect(
      within(screen.getByRole("region", { name: "Drama" })).getAllByRole("listitem"),
    ).toHaveLength(expected.length);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-such-anime" } });
    expect(screen.getByRole("status")).toHaveTextContent("0 guides matching your search");
    expect(within(archive()).queryByRole("list")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("region", { name: "Drama" })).toBeInTheDocument();
    expect(uniqueGuideRoutes().size).toBe(46);
  });

  it("opens the existing memory search tool", () => {
    renderPage();
    const listener = vi.fn();
    window.addEventListener("aniworth:memory", listener);
    try {
      fireEvent.click(screen.getByRole("button", { name: "Find a forgotten anime" }));
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("aniworth:memory", listener);
    }
  });
});
