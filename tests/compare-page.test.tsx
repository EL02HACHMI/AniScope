// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const { api } = vi.hoisted(() => ({ api: vi.fn() }));

vi.mock("../src/api", () => ({
  api,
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
});
