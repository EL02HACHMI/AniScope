// @vitest-environment jsdom
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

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

function renderCompare(path = "/compare") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ComparePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAPI.mockReturnValue({ data: undefined });
});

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

  it("links real catalogue duels for crawlers and newcomers", () => {
    useAPI.mockReturnValue({
      data: {
        items: [
          {
            a: { slug: "a", title: "Alpha", poster: null },
            b: { slug: "b", title: "Beta", poster: null },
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
  });
});
