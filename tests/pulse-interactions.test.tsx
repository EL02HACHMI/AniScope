// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {
  createPulseShareSVG,
  PulsePoll,
  PulseShare,
} from "../src/PulseInteractions";

const question = "Are you watching it?";
const key = (slug: string) => `aniworth:pulse:poll:${slug}`;
const articleURL = (slug: string) =>
  `${window.location.origin}/pulse/${encodeURIComponent(slug)}`;

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

function mockSharing(
  share?: ReturnType<typeof vi.fn>,
  writeText?: ReturnType<typeof vi.fn>,
) {
  vi.stubGlobal("navigator", {
    share,
    clipboard: writeText ? { writeText } : undefined,
  });
}

function parseSVG(svg: string) {
  return new DOMParser().parseFromString(svg, "image/svg+xml");
}

describe("PulsePoll", () => {
  it("offers an accessible personal poll without invented community results", () => {
    const { container } = render(
      <PulsePoll slug="first" question={question} />,
    );
    expect(
      screen.getByRole("group", { name: question }),
    ).toHaveAccessibleDescription(
      "Your choice stays on this device. No public vote counts.",
    );
    expect(screen.getByRole("region", { name: "Personal poll" })).toHaveClass(
      "pulse-poll",
    );
    expect(container.querySelector(".pulse-poll-options")).toBeInTheDocument();
    for (const name of ["Watching", "On my list", "Not for me"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      expect(screen.getByRole("button", { name })).toHaveAttribute(
        "type",
        "button",
      );
    }
    expect(container.textContent).not.toMatch(/\d|%|community|total votes/i);
    expect(
      screen.queryByRole("button", { name: "Clear choice" }),
    ).not.toBeInTheDocument();
  });

  it("saves, restores, changes, and clears a device-local choice", () => {
    const view = render(<PulsePoll slug="first" question={question} />);
    fireEvent.click(screen.getByRole("button", { name: "Watching" }));
    expect(window.localStorage.getItem(key("first"))).toBe("Watching");
    expect(screen.getByRole("status")).toHaveTextContent(
      "saved on this device",
    );
    view.unmount();
    render(<PulsePoll slug="first" question={question} />);
    expect(screen.getByRole("button", { name: "Watching" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "On my list" }));
    expect(window.localStorage.getItem(key("first"))).toBe("On my list");
    expect(screen.getByRole("button", { name: "Watching" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("button", { name: "On my list" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear choice" }));
    expect(window.localStorage.getItem(key("first"))).toBeNull();
    expect(screen.getByRole("button", { name: "On my list" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByRole("status")).toHaveTextContent("cleared");
  });

  it.each([
    "garbage",
    '{"choice":"Watching"}',
    '"Watching"',
    "watching",
    "null",
    "",
  ])("ignores malformed or unsupported stored choice %j", (stored) => {
    window.localStorage.setItem(key("first"), stored);
    render(<PulsePoll slug="first" question={question} />);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(3);
    expect(
      screen.queryByRole("button", { pressed: true }),
    ).not.toBeInTheDocument();
  });

  it.each(["Watching", "On my list", "Not for me"])(
    "restores valid choice %s",
    (choice) => {
      window.localStorage.setItem(key("first"), choice);
      render(<PulsePoll slug="first" question={question} />);
      expect(
        screen.getByRole("button", { name: choice, pressed: true }),
      ).toBeInTheDocument();
    },
  );

  it("resets by slug without requiring a key at the call site", () => {
    window.localStorage.setItem(key("second"), "Not for me");
    const view = render(<PulsePoll slug="first" question={question} />);
    fireEvent.click(screen.getByRole("button", { name: "Watching" }));
    view.rerender(<PulsePoll slug="second" question="Another question?" />);
    expect(
      screen.getByRole("group", { name: "Another question?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Not for me", pressed: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "On my list" }));
    expect(window.localStorage.getItem(key("first"))).toBe("Watching");
    expect(window.localStorage.getItem(key("second"))).toBe("On my list");
    view.rerender(<PulsePoll slug="new" question={question} />);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(3);
    view.rerender(<PulsePoll slug="first" question={question} />);
    expect(
      screen.getByRole("button", { name: "Watching", pressed: true }),
    ).toBeInTheDocument();
  });

  it("survives blocked access to localStorage and does not claim a save", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    render(<PulsePoll slug="first" question={question} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Device storage is unavailable",
    );
    fireEvent.click(screen.getByRole("button", { name: "Watching" }));
    expect(
      screen.getByRole("button", { name: "Watching", pressed: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("could not be saved");
    expect(screen.getByRole("status")).not.toHaveTextContent("is saved");
    fireEvent.click(screen.getByRole("button", { name: "Clear choice" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "could not be removed",
    );
  });

  it("handles read, write quota, and removal exceptions independently", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("read");
    });
    const write = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota");
      });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("remove");
    });
    render(<PulsePoll slug="first" question={question} />);
    expect(screen.getByRole("status")).toHaveTextContent("unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Watching" }));
    expect(screen.getByRole("status")).toHaveTextContent("could not be saved");
    fireEvent.click(screen.getByRole("button", { name: "Clear choice" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "cleared for this visit",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "could not be removed",
    );
    write.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Not for me" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "is saved on this device",
    );
  });
});

describe("PulseShare", () => {
  it("copies an encoded canonical URL without the current query or hash", async () => {
    window.history.replaceState(
      null,
      "",
      "/elsewhere?tracking=secret#fragment",
    );
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockSharing(undefined, writeText);
    render(<PulseShare slug="show / 日本?" title="A title" />);
    expect(
      screen.getByRole("region", { name: "Share this article" }),
    ).toHaveClass("pulse-share");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByText("Link copied.");
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      articleURL("show / 日本?"),
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("calls native share with navigator as its receiver", async () => {
    const share = vi.fn(function (this: unknown) {
      expect(this).toBe(navigator);
      return Promise.resolve();
    });
    const writeText = vi.fn();
    mockSharing(share, writeText);
    render(<PulseShare slug="first" title="An article" />);
    fireEvent.click(screen.getByRole("button", { name: "Share article" }));
    await screen.findByText("Article shared.");
    expect(share).toHaveBeenCalledExactlyOnceWith({
      title: "An article",
      url: articleURL("first"),
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("treats native cancellation as cancellation, without copying or labeling failure", async () => {
    const writeText = vi.fn();
    mockSharing(
      vi.fn().mockRejectedValue(new DOMException("Canceled", "AbortError")),
      writeText,
    );
    render(<PulseShare slug="first" title="An article" />);
    fireEvent.click(screen.getByRole("button", { name: "Share article" }));
    await screen.findByText("Sharing canceled.");
    expect(screen.getByRole("status")).not.toHaveTextContent(
      /fail|unavailable/i,
    );
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it.each(["missing", "rejected", "throws"])(
    "falls back to copying when native share is %s",
    async (mode) => {
      const share =
        mode === "missing"
          ? undefined
          : mode === "throws"
            ? vi.fn(() => {
                throw new Error("Unavailable");
              })
            : vi.fn().mockRejectedValue(new Error("Unavailable"));
      const writeText = vi.fn().mockResolvedValue(undefined);
      mockSharing(share, writeText);
      render(<PulseShare slug="first" title="An article" />);
      fireEvent.click(screen.getByRole("button", { name: "Share article" }));
      await screen.findByText("Link copied.");
      expect(writeText).toHaveBeenCalledExactlyOnceWith(articleURL("first"));
    },
  );

  it.each(["missing", "rejected", "throws"])(
    "offers a selectable read-only URL when clipboard is %s",
    async (mode) => {
      const writeText =
        mode === "missing"
          ? undefined
          : mode === "throws"
            ? vi.fn(() => {
                throw new Error("Blocked");
              })
            : vi.fn().mockRejectedValue(new Error("Denied"));
      mockSharing(undefined, writeText);
      render(<PulseShare slug="first" title="An article" />);
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
      const input = await screen.findByRole("textbox", { name: "Article URL" });
      expect(input).toHaveAttribute("readonly");
      expect(input).toHaveValue(articleURL("first"));
      const select = vi.spyOn(input as HTMLInputElement, "select");
      fireEvent.focus(input);
      expect(select).toHaveBeenCalledOnce();
      expect(screen.getByRole("status")).toHaveTextContent(
        "Select and copy the link below",
      );
      expect(screen.getByRole("status")).not.toHaveTextContent("Link copied");
    },
  );

  it("provides manual fallback when both native share and clipboard fail", async () => {
    mockSharing(vi.fn().mockRejectedValue(new Error("Native failed")));
    render(<PulseShare slug="first" title="An article" />);
    fireEvent.click(screen.getByRole("button", { name: "Share article" }));
    expect(
      await screen.findByRole("textbox", { name: "Article URL" }),
    ).toHaveValue(articleURL("first"));
  });

  it("clears an old fallback after copying succeeds and isolates state by slug", async () => {
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error("Denied"))
      .mockResolvedValue(undefined);
    mockSharing(undefined, writeText);
    const view = render(<PulseShare slug="first" title="First" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByRole("textbox");
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByText("Link copied.");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    view.rerender(<PulseShare slug="second" title="Second" />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(articleURL("second")),
    );
  });

  it("downloads a self-contained SVG Blob and revokes its URL after a delay", async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn().mockReturnValue("blob:pulse-card");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      "URL",
      Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }),
    );
    let downloaded: HTMLAnchorElement | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      downloaded =
        document.querySelector<HTMLAnchorElement>("a[download]") ?? undefined;
      expect(downloaded?.isConnected).toBe(true);
    });
    render(
      <PulseShare
        slug="safe / slug"
        title={'A <script>alert("x")</script> & title'}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Download share card" }),
    );
    expect(createObjectURL).toHaveBeenCalledOnce();
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe("image/svg+xml;charset=utf-8");
    expect(downloaded).toHaveAttribute("href", "blob:pulse-card");
    expect(downloaded).toHaveAttribute(
      "download",
      "anime-pulse-share-card.svg",
    );
    expect(downloaded?.isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:pulse-card");
    vi.useRealTimers();
    const source = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    const svg = parseSVG(source);
    expect(
      svg.querySelector("parsererror, script, image, foreignObject"),
    ).toBeNull();
    expect(svg.documentElement.textContent).toContain(
      articleURL("safe / slug"),
    );
    expect(svg.documentElement.textContent).toContain("Anime Pulse");
  });

  it("cleans up a Blob URL and link even if starting the download throws", () => {
    vi.useFakeTimers();
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      "URL",
      Object.assign(class extends URL {}, {
        createObjectURL: vi.fn().mockReturnValue("blob:failed"),
        revokeObjectURL,
      }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("Download denied");
    });
    render(<PulseShare slug="first" title="First" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Download share card" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "could not be downloaded",
    );
    expect(document.querySelector("a[download]")).toBeNull();
    cleanup();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:failed");
  });
});

describe("createPulseShareSVG", () => {
  it("escapes malicious title and URL content as XML text, including quotes and control characters", () => {
    const title =
      '<script>alert("x")</script> & \'quoted\' </text><image href="https://evil.test"/>\u0000\ud800';
    const url =
      "https://example.test/pulse/a?x=\"/><script>bad</script>&y='test'";
    const source = createPulseShareSVG(title, url);
    const svg = parseSVG(source);
    expect(
      svg.querySelector("parsererror, script, image, foreignObject"),
    ).toBeNull();
    expect(svg.querySelector("title")?.textContent).toBe(
      title.replaceAll("\u0000", "").replaceAll("\ud800", ""),
    );
    expect(svg.documentElement.textContent).toContain(url);
    expect(source).toContain("&lt;script&gt;");
    expect(source).toContain("&amp;");
    expect(source).toContain("&quot;");
    expect(source).toContain("&apos;");
    expect(svg.querySelectorAll("[href], [style]")).toHaveLength(0);
  });

  it.each([
    { name: "short titles", title: "Short title" },
    {
      name: "multi-line titles",
      title:
        "A longer article title that wraps naturally across multiple lines without losing its words",
    },
    { name: "long unbroken titles", title: "W".repeat(2000) },
    { name: "Unicode titles", title: "日本語とアニメの物語🌟".repeat(100) },
    { name: "very long titles", title: "many words ".repeat(300) },
    { name: "empty titles", title: "" },
  ])("bounds visible title lines for $name", ({ title }) => {
    const svg = parseSVG(
      createPulseShareSVG(title, "https://example.test/pulse/article"),
    );
    expect(svg.querySelector("parsererror")).toBeNull();
    const lines = [...svg.querySelectorAll("tspan")];
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(6);
    for (const line of lines) {
      expect(Array.from(line.textContent ?? "").length).toBeLessThanOrEqual(26);
      expect(Number(line.getAttribute("y"))).toBeLessThan(522);
    }
    if (title.length > 500) expect(lines[5].textContent).toMatch(/…$/);
    if (title === "Short title") expect(lines[0].textContent).toBe(title);
    if (title === "") expect(lines[0].textContent).toBe("Anime Pulse");
  });

  it("constrains long URLs to the card width", () => {
    const svg = parseSVG(
      createPulseShareSVG(
        "Title",
        `https://example.test/pulse/${"x".repeat(500)}`,
      ),
    );
    expect(
      svg
        .querySelector('text[lengthAdjust="spacingAndGlyphs"]')
        ?.getAttribute("textLength"),
    ).toBe("1056");
  });
});
