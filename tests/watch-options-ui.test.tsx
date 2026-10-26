// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { WatchOptions } from "../src/detail/WatchOptions";
import {
  watchPlatforms,
  watchPlatformSearchUrl,
} from "../src/shared/watch-availability";
import type { Anime } from "../src/shared/types";

vi.mock("../src/analytics", () => ({ trackOutboundEvent: vi.fn() }));

import { trackOutboundEvent } from "../src/analytics";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const anime = {
  id: "myanimelist:5114",
  title: "Fullmetal Alchemist: Brotherhood",
} as unknown as Anime;

function renderOptions() {
  return render(<WatchOptions anime={anime} title="Frieren" />);
}

describe("watch options section", () => {
  it("renders one official search card per supported platform", () => {
    renderOptions();
    for (const platform of watchPlatforms) {
      const link = screen.getByRole("link", {
        name: new RegExp(`^Search ${platform.name}`),
      });
      expect(link).toHaveAttribute(
        "href",
        watchPlatformSearchUrl(platform.id, "Frieren"),
      );
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("labels the section accessibly and carries the neutral availability note", () => {
    renderOptions();
    const heading = screen.getByRole("heading", { name: "Where to watch" });
    expect(heading).toHaveAccessibleName("Where to watch");
    expect(
      screen.getByText(
        "Links open each platform’s official search. AniWorth hosts no video and uses no affiliate links.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Official catalogue. Availability varies by country."),
    ).toHaveLength(watchPlatforms.length);
  });

  it("reports outbound clicks with the platform id and canonical anime id", () => {
    renderOptions();
    const link = screen.getByRole("link", { name: /^Search Netflix/ });
    fireEvent.click(link);
    expect(trackOutboundEvent).toHaveBeenCalledWith(
      "netflix",
      {
        animeId: "myanimelist:5114",
        language: "en",
        placement: "detail-watch",
      },
    );
  });
});
