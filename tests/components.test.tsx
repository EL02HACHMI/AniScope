// @vitest-environment jsdom
import React from "react";
import { it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { AnimeCard, Empty } from "../src/components";
import { anime } from "./fixtures";
afterEach(cleanup);
it("renders source-specific rating and accessible title link", () => {
  render(
    <MemoryRouter>
      <AnimeCard anime={anime} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/anime/anilist:1");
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
