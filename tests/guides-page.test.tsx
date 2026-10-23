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
  return screen.getByRole("region", { name: "The watchlist starts here." });
}

describe("guide archive", () => {
  it("renders all 46 guides and a featured route", () => {
    renderPage();
    expect(within(archive()).getAllByRole("listitem")).toHaveLength(46);
    expect(screen.getByRole("link", { name: /Featured guide:/ })).toHaveAttribute("href", "/guides/anime-like-frieren");
    expect(screen.getByRole("status")).toHaveTextContent("46 guides / All worlds");
  });

  it("searches anime titles including names with colons", () => {
    renderPage();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search guides" }), { target: { value: "Cyberpunk: Edgerunners" } });
    expect(within(archive()).getAllByRole("listitem")).toHaveLength(1);
    expect(within(archive()).getByRole("link", { name: /Anime like Cyberpunk: Edgerunners:/ })).toHaveAttribute("href", "/guides/anime-like-cyberpunk-edgerunners");
  });

  it("combines genre and search filters and can reset an empty state", () => {
    renderPage();
    const fantasy = screen.getByRole("button", { name: "Fantasy" });
    fireEvent.click(fantasy);
    expect(fantasy).toHaveAttribute("aria-pressed", "true");
    const expected = guides.filter((guide) => guideCardMeta(guide).genres.includes("Fantasy"));
    expect(within(archive()).getAllByRole("listitem")).toHaveLength(expected.length);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "no-such-anime" } });
    expect(screen.getByRole("status")).toHaveTextContent("0 guides / Fantasy");
    expect(within(archive()).queryByRole("list")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("button", { name: "All guides" })).toHaveAttribute("aria-pressed", "true");
    expect(within(archive()).getAllByRole("listitem")).toHaveLength(46);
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
