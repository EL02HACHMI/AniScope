// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import MethodologyPage from "../src/pages/MethodologyPage";

describe("methodology page", () => {
  it("documents the formulas, weights, thresholds and changelog", () => {
    render(
      <MemoryRouter>
        <MethodologyPage />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "How AniWorth scores anime" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Adjusted quality")).toBeInTheDocument();
    expect(screen.getByText("Personal fit")).toBeInTheDocument();
    expect(screen.getByText("Verdict thresholds")).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.tagName === "STRONG" && (el.textContent ?? "").startsWith("Watch")),
    ).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.tagName === "STRONG" && (el.textContent ?? "").startsWith("Skip")),
    ).toBeInTheDocument();
    expect(screen.getByText("Data sources and lineage")).toBeInTheDocument();
    expect(screen.getByText("Changelog")).toBeInTheDocument();
  });
});
