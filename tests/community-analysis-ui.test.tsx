// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { CommunityAnalysis } from "../src/CommunityAnalysis";
import type { CommunityAnalysis as CommunityReport, CommunityClaim } from "../src/shared/community-analysis";
import { anime } from "./fixtures";

const quote = "TEST FIXTURE: the measured pace makes the character relationships rewarding.";
const claim = (text: string): CommunityClaim => ({text, citations: [{ reviewId: "fixture:review", quote }]});
const report: CommunityReport = {
  schemaVersion: 1,
  animeId: anime.id,
  language: "en",
  contextHash: "a".repeat(64),
  inputHash: "b".repeat(64),
  generatedAt: "2026-10-25T12:00:00Z",
  expiresAt: 9999999999999,
  model: "TEST FIXTURE",
  consensus: claim("TEST FIXTURE: Its character relationships reward viewers who appreciate measured pacing, while readers seeking speed may find it difficult to stay engaged."),
  loved: [claim("TEST FIXTURE: Character relationships make the measured pace rewarding.")],
  shortcomings: [],
  forWhom: claim("TEST FIXTURE: Try it if you enjoy patient character development."),
  skipIf: null,
  comparison: {
    animeId: "anilist:2",
    title: "TEST FIXTURE comparison",
    path: "/anime/test-fixture-comparison-2",
    sharedGenres: ["Sci-Fi"],
    argument: claim("TEST FIXTURE: You may enjoy this shared catalogue genre with its measured character focus."),
  },
  score: { value: 8.2, scale: 10, votes: 1234, provider: "tenrai" },
  scope: { received: 8, analyzed: 7, excludedSpoilers: 1, sources: ["tenrai"], counts: { positive: 4, mixed: 1, negative: 2, unclassified: 0 } },
  evidence: [{ id: "fixture:review", author: "TEST FIXTURE reviewer", provider: "tenrai", url: "https://example.invalid/reviews/1", text: quote }],
  seo: { title: "TEST FIXTURE: Characters worth your patience", description: "TEST FIXTURE: Patient character development, 8.2/10. Decide if it fits your taste.", urlSlug: "test-fixture-1", hook: claim("Characters worth your patience"), summary: claim("Patient character development") },
};

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); document.head.innerHTML = ""; });

it("shows the consensus, sample caveat and exact cited evidence with a real catalogue comparison", () => {
  render(<MemoryRouter><CommunityAnalysis report={report} /></MemoryRouter>);
  expect(screen.getByText(report.consensus.text)).toBeVisible();
  expect(screen.getByText(/7 selected reviews/)).toHaveTextContent("does not represent the entire community");
  expect(screen.getByText(/Audience score:/)).toHaveTextContent("8.2/10");
  expect(screen.getByRole("link", { name: "TEST FIXTURE comparison" })).toHaveAttribute("href", report.comparison!.path);
  const firstEvidence = screen.getAllByText("View source evidence")[0].closest("details")!;
  fireEvent.click(within(firstEvidence).getByText("View source evidence"));
  expect(within(firstEvidence).getByText(quote)).toBeInTheDocument();
  expect(within(firstEvidence).getByRole("link", {name: "Read the original"})).toHaveAttribute("href", report.evidence[0].url);
  expect(within(firstEvidence).getByRole("link", {name: "Read the original"})).toHaveAttribute("rel", "noopener noreferrer");
  const shortcomings = screen.getByRole("region", {name: "Where it falls short"});
  expect(within(shortcomings).queryByRole("list")).not.toBeInTheDocument();
  expect(within(shortcomings).getByText(/not provide enough evidence/)).toBeInTheDocument();
});

it("provides an honest empty state without inventing a comparison or cons", () => {
  render(<MemoryRouter><CommunityAnalysis /></MemoryRouter>);
  expect(screen.getByText(/not available yet/)).toBeVisible();
  expect(screen.getByRole("link", {name: "Read audience reviews"})).toHaveAttribute("href", "#opinions");
  expect(screen.queryByText(/If you liked/)).not.toBeInTheDocument();
});

it("offers retry on an error and keeps a prepared analysis visible during refreshing", () => {
  const onRetry = vi.fn();
  const view = render(<MemoryRouter><CommunityAnalysis error onRetry={onRetry} /></MemoryRouter>);
  expect(screen.getByRole("alert")).toHaveTextContent("could not load");
  fireEvent.click(screen.getByRole("button", {name: "Try again"}));
  expect(onRetry).toHaveBeenCalledOnce();
  view.rerender(<MemoryRouter><CommunityAnalysis report={report} loading error onRetry={onRetry} /></MemoryRouter>);
  expect(screen.getByText(report.consensus.text)).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
