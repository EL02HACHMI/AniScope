// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PulsePage from "../src/pages/PulsePage";
import PulseArticlePage from "../src/pages/PulseArticlePage";
import {
  aniwaCategories,
  aniwaDescription,
  aniwaPosts,
  aniwaReadingMinutes,
} from "../src/shared/aniwa";
import { guideCardMeta, guides } from "../src/shared/guides";
import { grantAnalyticsConsent } from "../src/analytics";
import { anime } from "./fixtures";

const { useAPI } = vi.hoisted(() => ({ useAPI: vi.fn() }));
vi.mock("../src/api", () => ({ useAPI }));
vi.mock("../src/pages/GuideArtwork", () => ({ GuideArtwork: () => null }));

beforeEach(() => {
  localStorage.clear();
  useAPI.mockReturnValue({ data: { items: [] } });
  document.head.innerHTML = '<meta name="description" content="Previous page">';
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  document.head.innerHTML = "";
  document.title = "";
  delete window.gtag;
});

function renderPage(path = "/pulse") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/pulse" element={<PulsePage />} />
        <Route path="/pulse/:slug" element={<PulseArticlePage />} />
      </Routes>
    </MemoryRouter>,
  );
}
function archive() {
  return screen.getByRole("region", {
    name: "Less scrolling. More substance.",
  });
}
function follow() {
  return screen.getByRole("complementary", {
    name: "From the conversation to your watchlist.",
  });
}

const frierenPost = aniwaPosts.find((post) => post.anime === "Frieren")!;
const frieren = {
  ...anime,
  id: "anilist:154587",
  malId: 52991,
  title: "Frieren: Beyond Journey's End",
  titles: ["Sousou no Frieren"],
};

describe("Anime Pulse archive", () => {
  it("renders all 29 actual article cards, categories, source date and metadata", () => {
    renderPage();
    expect(aniwaPosts).toHaveLength(29);
    expect(within(archive()).getAllByRole("article")).toHaveLength(29);
    expect(screen.getByRole("status")).toHaveTextContent(
      "29 articles / All posts",
    );
    const filters = screen.getByRole("group", {
      name: "Filter articles by topic",
    });
    expect(
      within(filters)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual([...aniwaCategories]);
    expect(
      within(filters).getByRole("button", { name: "All posts" }),
    ).toHaveAttribute("aria-pressed", "true");
    for (const post of aniwaPosts) {
      const link = within(archive()).getByRole("link", {
        name: new RegExp(post.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      });
      expect(link).toHaveAttribute("href", `/pulse/${post.slug}`);
      expect(within(link).getByRole("img")).toHaveAttribute("src", post.image);
      expect(within(link).getByRole("img")).toHaveAccessibleName(post.imageAlt);
      expect(link).toHaveTextContent(`${aniwaReadingMinutes(post)} min read`);
      expect(link).toHaveTextContent(`Checked ${post.published}`);
    }
    expect(screen.getByText(/Curated, not algorithm-ranked/)).toHaveTextContent(
      "Sources checked 31 October 2026",
    );
    const featured = aniwaPosts.find(
      (post) => post.category === "In the conversation",
    )!;
    expect(
      screen.getByRole("link", { name: `Featured: ${featured.title}` }),
    ).toHaveAttribute("href", `/pulse/${featured.slug}`);
    expect(document.title).toBe(
      "Anime Pulse | Curated anime conversations | AniWorth",
    );
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      "content",
      aniwaDescription,
    );
  });

  it.each(aniwaCategories.slice(1))(
    "filters the real archive by %s",
    (category) => {
      renderPage();
      fireEvent.click(screen.getByRole("button", { name: category }));
      expect(screen.getByRole("button", { name: category })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const expected = aniwaPosts.filter((post) => post.category === category);
      expect(within(archive()).getAllByRole("article")).toHaveLength(
        expected.length,
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        `${expected.length} articles / ${category}`,
      );
      expect(
        within(archive())
          .getAllByRole("article")
          .map((card) => within(card).getByRole("heading").textContent),
      ).toEqual(expected.map((post) => post.title));
    },
  );

  it("combines a trimmed case-insensitive search with category and resets an empty result", () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "In the conversation" }),
    );
    const search = screen.getByRole("searchbox", {
      name: "Search Anime Pulse",
    });
    fireEvent.change(search, { target: { value: "  FRIEREN  " } });
    const expected = aniwaPosts.filter(
      (post) =>
        post.category === "In the conversation" && post.anime === "Frieren",
    );
    expect(within(archive()).getAllByRole("article")).toHaveLength(
      expected.length,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "1 article / In the conversation",
    );
    fireEvent.change(search, { target: { value: "no-such-pulse-story" } });
    expect(within(archive()).queryByRole("article")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "0 articles / In the conversation",
    );
    expect(
      screen.getByRole("heading", { name: "No stories found just yet." }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(search).toHaveValue("");
    expect(screen.getByRole("button", { name: "All posts" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(archive()).getAllByRole("article")).toHaveLength(29);
  });

  it("opens By Memory with the existing application event", () => {
    renderPage();
    const listener = vi.fn();
    window.addEventListener("aniworth:memory", listener);
    try {
      fireEvent.click(
        screen.getByRole("button", { name: "Find it by memory" }),
      );
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("aniworth:memory", listener);
    }
  });
});

describe("Anime Pulse articles", () => {
  it.each(aniwaPosts)(
    "navigates to $slug with actual content, source checks and metadata",
    (post) => {
      renderPage();
      const card = within(archive())
        .getAllByRole("article")
        .find((item) =>
          within(item).queryByRole("heading", { name: post.title }),
        )!;
      fireEvent.click(within(card).getByRole("link"));
      expect(
        screen.getByRole("heading", { level: 1, name: post.title }),
      ).toBeInTheDocument();
      expect(document.title).toBe(`${post.title} | Anime Pulse | AniWorth`);
      expect(
        document.querySelector('meta[name="description"]'),
      ).toHaveAttribute("content", post.excerpt);
      expect(screen.getByText(post.question)).toBeInTheDocument();
      expect(screen.getByText(post.excerpt)).toBeInTheDocument();
      expect(screen.getByText(post.takeaway)).toBeInTheDocument();
      expect(
        screen.getByText(`${aniwaReadingMinutes(post)} min read`),
      ).toBeInTheDocument();
      expect(screen.getByText("English · Spoiler-aware")).toBeInTheDocument();
      expect(screen.getByRole("img", { name: post.imageAlt })).toHaveAttribute(
        "src",
        post.image,
      );
      const context = screen.getByRole("complementary", {
        name: "Why this topic is in Pulse",
      });
      expect(context).toHaveTextContent(post.sections[0].paragraphs[0]);
      expect(context).toHaveTextContent(`Checked ${post.published}`);
      expect(context).toHaveTextContent(
        "An editorial selection, not a measured trending rank.",
      );
      expect(
        within(context).getByRole("link", { name: post.sources[0].label }),
      ).toHaveAttribute("href", post.sources[0].url);
      const contents = screen.getByRole("navigation", {
        name: "In this article",
      });
      post.sections.forEach((section, index) => {
        expect(
          screen.getByRole("heading", { name: section.heading }),
        ).toBeInTheDocument();
        expect(
          within(contents).getByRole("link", { name: section.heading }),
        ).toHaveAttribute("href", `#section-${index + 1}`);
        for (const paragraph of section.paragraphs)
          expect(screen.getByText(paragraph)).toBeInTheDocument();
        for (const bullet of section.bullets ?? [])
          expect(screen.getByText(bullet)).toBeInTheDocument();
      });
      if (post.infographic)
        expect(screen.getByText(post.infographic.title)).toBeInTheDocument();
      const sources = screen.getByRole("region", {
        name: "Sources & further reading",
      });
      expect(sources).toHaveTextContent(`Checked ${post.published}`);
      expect(
        within(within(sources).getByRole("list")).getAllByRole("link"),
      ).toHaveLength(post.sources.length);
      for (const source of post.sources) {
        const link = within(sources).getByRole("link", { name: source.label });
        expect(link).toHaveAttribute("href", source.url);
        expect(link).toHaveAttribute("target", "_blank");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
      }
      const related = screen.getByRole("navigation", {
        name: "Related Anime Pulse articles",
      });
      const links = within(related).getAllByRole("link");
      expect(links).toHaveLength(4);
      for (const link of links.slice(0, 3)) {
        expect(link).not.toHaveAttribute("href", `/pulse/${post.slug}`);
        expect(
          aniwaPosts.some(
            (candidate) =>
              link.getAttribute("href") === `/pulse/${candidate.slug}`,
          ),
        ).toBe(true);
      }
      expect(
        within(related).getByRole("link", { name: /Browse all 29 articles/ }),
      ).toHaveAttribute("href", "/pulse");
      fireEvent.click(
        screen.getByRole("link", { name: "All Anime Pulse articles" }),
      );
      expect(within(archive()).getAllByRole("article")).toHaveLength(29);
    },
  );

  it("offers a safe archive return and not-found metadata for an unknown article", () => {
    renderPage("/pulse/not-a-real-article");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "This conversation hasn’t started.",
    );
    expect(document.title).toBe("Article not found | Anime Pulse");
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      "content",
      "Explore original Anime Pulse articles on AniWorth.",
    );
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(useAPI).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Back to Anime Pulse" }));
    expect(within(archive()).getAllByRole("article")).toHaveLength(29);
  });

  it("uses the matching catalogue anime, not the first API result", () => {
    useAPI.mockReturnValue({ data: { items: [anime, frieren] } });
    renderPage(`/pulse/${frierenPost.slug}`);
    expect(useAPI).toHaveBeenCalledWith("/search?q=Frieren&limit=8");
    expect(
      within(follow()).getByRole("link", {
        name: "Frieren: reviews & verdict",
      }),
    ).toHaveAttribute("href", "/anime/frieren-beyond-journey-s-end-52991");
    expect(
      within(follow()).queryByRole("link", {
        name: /Find Frieren in the catalogue/,
      }),
    ).not.toBeInTheDocument();
  });

  it.each([{ items: [] }, { items: [anime] }])(
    "falls back to an encoded search without an exact catalogue match (%j)",
    ({ items }) => {
      useAPI.mockReturnValue({ data: { items } });
      const post = aniwaPosts.find((item) => item.anime === "Steins;Gate")!;
      renderPage(`/pulse/${post.slug}`);
      expect(useAPI).toHaveBeenCalledWith("/search?q=Steins%3BGate&limit=8");
      expect(
        within(follow()).getByRole("link", {
          name: "Find Steins;Gate in the catalogue",
        }),
      ).toHaveAttribute("href", "/search?q=Steins%3BGate");
      expect(
        within(follow()).queryByRole("link", { name: /reviews & verdict/ }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(aniwaPosts)(
    "provides real guides and a qualified legal streaming search for $slug",
    (post) => {
      renderPage(`/pulse/${post.slug}`);
      const expected = guides.filter(
        (guide) =>
          guideCardMeta(guide).name.toLowerCase() === post.anime.toLowerCase(),
      );
      if (expected.length) {
        expect(
          within(follow())
            .getAllByRole("link", { name: `More anime like ${post.anime}` })
            .map((link) => link.getAttribute("href")),
        ).toEqual(expected.map((guide) => `/guides/${guide.slug}`));
      } else {
        expect(
          within(follow()).getByRole("link", {
            name: "Find your next watch in our guides",
          }),
        ).toHaveAttribute("href", "/guides");
      }
      const streaming = within(follow()).getByRole("link", {
        name: "Search Crunchyroll",
      });
      const url = new URL(streaming.getAttribute("href")!);
      expect(url.origin + url.pathname).toBe(
        "https://www.crunchyroll.com/search",
      );
      expect(url.searchParams.get("q")).toBe(post.anime);
      expect(streaming).toHaveAttribute("target", "_blank");
      expect(streaming).toHaveAttribute("rel", "noopener noreferrer");
      expect(follow()).toHaveTextContent(
        "A search link is not a promise that a title is licensed in your region",
      );
    },
  );

  it("emits By Memory and consent-gated catalogue, guide and memory actions", () => {
    renderPage(`/pulse/${frierenPost.slug}`);
    const listener = vi.fn();
    window.gtag = vi.fn();
    window.addEventListener("aniworth:memory", listener);
    try {
      const memory = within(follow()).getByRole("button", {
        name: /Try By Memory/,
      });
      fireEvent.click(memory);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(window.gtag).not.toHaveBeenCalled();
      grantAnalyticsConsent();
      for (const name of [/in the catalogue/, "More anime like Frieren"]) {
        const link = within(follow()).getByRole("link", { name });
        link.addEventListener("click", (event) => event.preventDefault(), {
          once: true,
        });
        fireEvent.click(link);
      }
      fireEvent.click(memory);
      expect(listener).toHaveBeenCalledTimes(2);
      expect(window.gtag).toHaveBeenCalledTimes(3);
      for (const action of ["catalogue", "guide", "memory"]) {
        expect(window.gtag).toHaveBeenCalledWith(
          "event",
          `pulse_${action}_click`,
          { article_slug: frierenPost.slug },
        );
      }
    } finally {
      window.removeEventListener("aniworth:memory", listener);
    }
  });
});
