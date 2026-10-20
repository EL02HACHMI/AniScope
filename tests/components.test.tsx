// @vitest-environment jsdom
import React from "react";
import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { AnimeCard, Empty } from "../src/components";
import { renderSynopsis } from "../src/AnimeIntroduction";
import { anime } from "./fixtures";
afterEach(cleanup);
it("renders source-specific rating and accessible title link", () => {
  render(
    <MemoryRouter>
      <AnimeCard anime={anime} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/anime/test-fixture-cowboy-bebop-1");
  expect(screen.getByText("85")).toBeInTheDocument();
  expect(screen.getByText("/100 · AniList")).toBeInTheDocument();
});
it("offers configuration help when no authentic data is available", () => {
  render(
    <MemoryRouter>
      <Empty />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/sources");
});
it("renders linked Markdown images instead of exposing the source syntax", () => {
  render(
    <>
      {renderSynopsis(
        "Read this [![Poster for [Oshi No Ko] Season 3](https://cdn.example/poster.webp)](https://example.com)",
      )}
    </>,
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    "https://cdn.example/poster.webp",
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "alt",
    "Poster for [Oshi No Ko] Season 3",
  );
  expect(screen.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.com",
  );
  expect(screen.queryByText(/\[!\[/)).not.toBeInTheDocument();
});
it("keeps Premium gated content hidden until the visitor asks, then links to /premium", async () => {
  // jsdom has no native dialog implementation; browser focus/close is tested
  // separately in Chromium. This stub models only showModal's open attribute.
  const originalShowModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  const { PremiumGate } = await import("../src/PremiumGate");
  render(
    <MemoryRouter>
      <PremiumGate label="Estimate my affinity (Premium)">
        <p>hidden premium body</p>
      </PremiumGate>
    </MemoryRouter>,
  );
  expect(screen.queryByText("hidden premium body")).not.toBeInTheDocument();
  const toggle = screen.getByRole("button");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "true"));
  expect(screen.getByText(/Premium unlocks personalized AI verdicts/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /See Premium plans/ })).toHaveAttribute(
    "href",
    "/premium",
  );
  HTMLDialogElement.prototype.showModal = originalShowModal;
});
it("routes the locked banner to the subscription page instead of a dead button", async () => {
  const { PremiumLock } = await import("../src/PremiumLock");
  render(
    <MemoryRouter>
      <PremiumLock />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link", { name: /See Premium/ });
  expect(link).toHaveAttribute("href", "/premium");
});
