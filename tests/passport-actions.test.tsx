// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { PassportActions } from "../src/passport/PassportActions";
import { passportStore } from "../src/passport/passport-store";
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
  genres: ["Adventure"],
  publicPath: "/anime/frieren-58567",
} as unknown as Anime;

describe("passport detail actions", () => {
  it("records the visit automatically when the anime loads", () => {
    render(<PassportActions anime={FRIEREN} />);
    expect(passportStore.current().viewed).toHaveLength(1);
    expect(passportStore.current().viewed[0].id).toBe(FRIEREN.id);
  });

  it("toggles the watchlist with an accessible pressed state", () => {
    render(<PassportActions anime={FRIEREN} />);
    const button = screen.getByRole("button", { name: "Add to my list" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(
      screen.getByRole("button", { name: "Saved to my list" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Saved to my list" }));
    expect(screen.getByRole("button", { name: "Add to my list" })).toBeInTheDocument();
  });

  it("stores and clears a local rating through the select", () => {
    render(<PassportActions anime={FRIEREN} />);
    const select = screen.getByLabelText("My rating");
    fireEvent.change(select, { target: { value: "8" } });
    expect(passportStore.current().ratings[0].rating).toBe(8);
    fireEvent.change(select, { target: { value: "" } });
    expect(passportStore.current().ratings).toHaveLength(0);
  });

  it("mentions the browser-only storage on the detail page", () => {
    render(<PassportActions anime={FRIEREN} />);
    expect(
      screen.getByText(/Stored only in this browser/),
    ).toBeInTheDocument();
  });
});
