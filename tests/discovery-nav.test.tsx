// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { DiscoveryNav } from "../src/DiscoveryNav";

afterEach(cleanup);

function renderNav(path = "/", mobile = false) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <nav aria-label="Main">
        <DiscoveryNav mobile={mobile} />
        <Link to="/discover">Discover</Link>
      </nav>
      <button type="button">Outside</button>
      <Routes>
        <Route path="/guides/*" element={<h1>Guides route</h1>} />
        <Route path="/pulse" element={<h1>Pulse route</h1>} />
        <Route path="/pulse/:slug" element={<h1>Pulse article route</h1>} />
        <Route path="*" element={<h1>Other route</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

function trigger() {
  return screen.getByRole("button", { name: "Explore" });
}

function panel() {
  return document.getElementById(trigger().getAttribute("aria-controls")!)!;
}

describe("discovery navigation", () => {
  it("hides destination links by default and connects a native disclosure button", () => {
    renderNav();
    expect(trigger()).toHaveAttribute("type", "button");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).not.toHaveAttribute("aria-haspopup");
    expect(panel()).toHaveAttribute("hidden");
    expect(
      screen.queryByRole("link", { name: "Guides" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Anime Pulse" }),
    ).not.toBeInTheDocument();
  });

  it("toggles ordinary links with descriptive cards, not ARIA menu items", () => {
    renderNav();
    fireEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).not.toHaveAttribute("hidden");
    expect(screen.getByRole("link", { name: "Guides" })).toHaveAttribute(
      "href",
      "/guides",
    );
    expect(
      screen.getByRole("link", { name: "Guides" }),
    ).toHaveAccessibleDescription("Curated routes to your next anime.");
    expect(screen.getByRole("link", { name: "Anime Pulse" })).toHaveAttribute(
      "href",
      "/pulse",
    );
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    fireEvent.click(trigger());
    expect(panel()).toHaveAttribute("hidden");
  });

  it("closes on Escape from a link and restores trigger focus", () => {
    renderNav();
    fireEvent.click(trigger());
    const link = screen.getByRole("link", { name: "Anime Pulse" });
    link.focus();
    fireEvent.keyDown(link, { key: "Escape" });
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).toHaveFocus();
    expect(panel()).toHaveAttribute("hidden");
  });

  it("ignores internal pointers and closes on an outside pointer without stealing focus", () => {
    renderNav();
    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByRole("link", { name: "Guides" }));
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    const outside = screen.getByRole("button", { name: "Outside" });
    outside.focus();
    fireEvent.pointerDown(outside);
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(outside).toHaveFocus();
  });

  it.each([
    "/guides",
    "/guides/anime-like-frieren",
    "/pulse",
    "/pulse/a-conversation",
  ])("marks the parent and matching destination active at %s", (path) => {
    renderNav(path);
    expect(trigger()).toHaveClass("active");
    fireEvent.click(trigger());
    const name = path.startsWith("/guides") ? "Guides" : "Anime Pulse";
    const other = name === "Guides" ? "Anime Pulse" : "Guides";
    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: other })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it.each(["/", "/discover", "/guides-extra", "/pulse-extra"])(
    "does not mark unrelated paths active at %s",
    (path) => {
      renderNav(path);
      expect(trigger()).not.toHaveClass("active");
    },
  );

  it.each(["Guides", "Anime Pulse"])(
    "routes through the %s card and closes",
    (name) => {
      renderNav();
      fireEvent.click(trigger());
      fireEvent.click(screen.getByRole("link", { name }));
      expect(
        screen.getByRole("heading", {
          name: name === "Guides" ? "Guides route" : "Pulse route",
        }),
      ).toBeInTheDocument();
      expect(trigger()).toHaveAttribute("aria-expanded", "false");
      expect(panel()).toHaveAttribute("hidden");
      expect(trigger()).toHaveClass("active");
    },
  );

  it("closes even when the destination is already the current route", () => {
    renderNav("/pulse");
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("link", { name: "Anime Pulse" }));
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on route changes initiated elsewhere", () => {
    renderNav("/pulse/a-conversation");
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("link", { name: "Discover" }));
    expect(
      screen.getByRole("heading", { name: "Other route" }),
    ).toBeInTheDocument();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(trigger()).not.toHaveClass("active");
  });

  it("leaves Tab unhandled and links in their natural DOM order", () => {
    renderNav();
    trigger().focus();
    fireEvent.click(trigger());
    expect(trigger()).toHaveFocus();
    expect(fireEvent.keyDown(trigger(), { key: "Tab" })).toBe(true);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      [
        "GuidesCurated routes to your next anime.",
        "Anime PulseAnime conversations worth following.",
        "PassportYour private anime journal, stored in your browser.",
        "Discover",
      ],
    );
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("tabindex");
    }
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
  });

  it("gives simultaneous desktop and mobile instances distinct controlled panels", () => {
    render(
      <MemoryRouter>
        <DiscoveryNav />
        <DiscoveryNav mobile />
      </MemoryRouter>,
    );
    const [desktop, mobile] = screen.getAllByRole("button", {
      name: "Explore",
    });
    const desktopId = desktop.getAttribute("aria-controls")!;
    const mobileId = mobile.getAttribute("aria-controls")!;
    expect(desktopId).not.toBe(mobileId);
    expect(document.getElementById(desktopId)).toHaveAttribute("hidden");
    expect(document.getElementById(mobileId)).toHaveAttribute("hidden");
    expect(mobile.parentElement).toHaveClass("discovery-nav--mobile");
    fireEvent.click(mobile);
    expect(mobile).toHaveAttribute("aria-expanded", "true");
    expect(desktop).toHaveAttribute("aria-expanded", "false");
    const ids = [...document.querySelectorAll("[id]")].map(
      (element) => element.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
