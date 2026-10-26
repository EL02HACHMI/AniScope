// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import PassportPage from "../src/pages/PassportPage";
import { passportStore } from "../src/passport/passport-store";
import { emptyPassport, trackViewed, toggleWatchlist } from "../src/shared/passport";
import type { Anime } from "../src/shared/types";

beforeEach(() => {
  localStorage.clear();
  passportStore.clear();
});

afterEach(cleanup);

const FRIEREN = {
  id: "myanimelist:58567",
  title: "Frieren",
  poster: null,
  genres: ["Adventure", "Fantasy", "Drama"],
  publicPath: "/anime/frieren-58567",
} as unknown as Anime;
const FMAB = {
  id: "myanimelist:5114",
  title: "Fullmetal Alchemist: Brotherhood",
  poster: null,
  genres: ["Action", "Adventure", "Drama"],
  publicPath: "/anime/fullmetal-alchemist-brotherhood-5114",
} as unknown as Anime;

function renderPage() {
  return render(
    <MemoryRouter>
      <PassportPage />
    </MemoryRouter>,
  );
}

describe("passport page", () => {
  it("shows the empty state with a route back to discovery", () => {
    renderPage();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your passport is blank",
    );
    expect(screen.getByRole("link", { name: "Discover anime" })).toHaveAttribute(
      "href",
      "/discover",
    );
  });

  it("renders stats, radar, badges and history from local data", () => {
    let record = emptyPassport();
    record = trackViewed(record, FRIEREN, "2026-10-26T10:00:00.000Z");
    record = trackViewed(record, FMAB, "2026-10-26T11:00:00.000Z");
    record = toggleWatchlist(record, FRIEREN, "2026-10-26T11:30:00.000Z");
    passportStore.replace(record);
    renderPage();
    expect(screen.getByText("Recently viewed")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Fullmetal Alchemist: Brotherhood" }),
    ).toHaveAttribute("href", "/anime/fullmetal-alchemist-brotherhood-5114");
    // Two viewed + one saved = Adventure 2, Drama 2, Action 1, Fantasy 1.
    const radar = screen.getByRole("img", { name: /Radar chart of your/ });
    expect(radar).toHaveAttribute("aria-label");
    expect(screen.getByRole("progressbar", { name: "Explorer" })).toHaveAttribute(
      "aria-valuenow",
      "2",
    );
  });

  it("offers data controls: export, import and a two-step clear", () => {
    passportStore.replace(trackViewed(emptyPassport(), FRIEREN, "2026-10-26T10:00:00.000Z"));
    renderPage();
    expect(screen.getByRole("button", { name: /Export JSON/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Import JSON/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Yes, erase my passport" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Clear my passport/ }));
    expect(
      screen.getByRole("button", { name: "Yes, erase my passport" }),
    ).toBeInTheDocument();
  });

  it("keeps the share button disabled while the passport is empty", () => {
    renderPage();
    expect(screen.getByRole("button", { name: "Download PNG" })).toBeDisabled();
  });
});
