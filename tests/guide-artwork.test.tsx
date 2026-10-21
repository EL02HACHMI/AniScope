// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { GuideArtwork } from "../src/pages/GuideArtwork";
import { findGuideAnime } from "../src/shared/guide-artwork";
import { anime } from "./fixtures";

const { useAPI } = vi.hoisted(() => ({ useAPI: vi.fn() }));
vi.mock("../src/api", () => ({ useAPI }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const frieren = { ...anime, title: "Frieren: Beyond Journey's End", titles: ["Sousou no Frieren"], banner: "https://example.com/frieren-banner.jpg", poster: "https://example.com/frieren-poster.jpg", posterSmall: "https://example.com/frieren-small.jpg" };

describe("anime-specific guide artwork", () => {
  it("recognizes editorial short names and official catalogue titles", () => {
    expect(findGuideAnime("Frieren", [anime, frieren])).toBe(frieren);
    expect(findGuideAnime("TEST FIXTURE — Cowboy Bebop", [anime])).toBe(anime);
  });

  it("does not display a different anime just because it is the first search result", () => {
    expect(findGuideAnime("Frieren", [anime])).toBeUndefined();
    useAPI.mockReturnValue({ data: { items: [anime] } });
    const { container } = render(<GuideArtwork title="Frieren" className="test-art" landscape eager />);
    expect(container.querySelector("img")).toBeNull();
  });

  it("uses the matching anime's full banner for cinematic cards", () => {
    useAPI.mockReturnValue({ data: { items: [anime, frieren] } });
    const { container } = render(<GuideArtwork title="Frieren" className="test-art" landscape eager />);
    expect(container.querySelector("img")).toHaveAttribute("src", frieren.banner);
    expect(useAPI).toHaveBeenCalledWith("/search?q=Frieren&limit=8", true);
  });

  it("falls back to a full-size poster when no banner is supplied", () => {
    useAPI.mockReturnValue({ data: { items: [{ ...frieren, banner: null }] } });
    const { container } = render(<GuideArtwork title="Frieren" className="test-art" landscape eager />);
    expect(container.querySelector("img")).toHaveAttribute("src", frieren.poster);
  });

  it("removes broken remote images so local background artwork remains visible", () => {
    useAPI.mockReturnValue({ data: { items: [frieren] } });
    const { container } = render(<GuideArtwork title="Frieren" className="test-art" landscape eager />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
  });

  it("keeps small catalogue covers for article recommendations", () => {
    useAPI.mockReturnValue({ data: { items: [frieren] } });
    const { container } = render(<GuideArtwork title="Frieren" className="test-art" eager />);
    expect(container.querySelector("img")).toHaveAttribute("src", frieren.posterSmall);
  });
});
