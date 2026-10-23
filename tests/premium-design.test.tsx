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
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import PremiumPage from "../src/pages/PremiumPage";
import { setLocale } from "../src/i18n";
import type { Config } from "../src/api";
import type { PremiumAccess } from "../src/auth";

const user = {
  id: "premium-design-user",
  name: "Anime Fan",
  email: "fan@example.test",
};
const donations = ["3", "8", "17"];
const defaultConfig: Config = {
  authEnabled: true,
  aiEnabled: false,
  contactEmail: "support@example.test",
  genres: [],
  billing: {
    premiumPurchaseEnabled: true,
    subscriptionEnabled: true,
    donations,
  },
};
const clients: QueryClient[] = [];

beforeEach(() => {
  setLocale("en");
});

afterEach(() => {
  cleanup();
  setLocale("fr");
  localStorage.removeItem("aniscope.language");
  for (const client of clients.splice(0)) client.clear();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function unavailable(message: string) {
  return json({ error: { code: "TEST_UNAVAILABLE", message } }, 400);
}

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location">{location.pathname + location.search}</div>
  );
}

type FixtureOptions = {
  account?: "signedIn" | "signedOut" | "pending" | "error" | "disabled";
  access?: PremiumAccess;
  accessState?: "pending" | "error";
  config?: Config;
  path?: string;
  responses?: Record<string, () => Response | Promise<Response>>;
};

function renderPremium(options: FixtureOptions = {}) {
  const account = options.account ?? "signedIn";
  const config = options.config ?? {
    ...defaultConfig,
    authEnabled: account !== "disabled",
  };
  const access = options.access ?? { active: false, hasSubscription: false };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  client.setQueryData(["/config"], config);
  if (!options.accessState) client.setQueryData(["/billing/access"], access);
  if (account === "signedIn") client.setQueryData(["/auth/me"], user);
  if (account === "signedOut") client.setQueryData(["/auth/me"], null);

  // Keep the real hooks and API parser: mutations must update the same cache
  // observed by useAPI, rather than a second hand-maintained mock state.
  const handlers = new Map<string, () => Response | Promise<Response>>([
    ["/config", () => json(config)],
    [
      "/auth/me",
      () =>
        account === "pending"
          ? new Promise<Response>(() => {})
          : account === "error"
            ? unavailable("Account lookup failed")
            : json(user),
    ],
    [
      "/billing/access",
      () =>
        options.accessState === "pending"
          ? new Promise<Response>(() => {})
          : options.accessState === "error"
            ? unavailable("Access lookup failed")
            : json(access),
    ],
  ]);
  for (const [path, handler] of Object.entries(options.responses ?? {}))
    handlers.set(path, handler);
  const fetch = vi.fn((input: RequestInfo | URL, _init?: RequestInit) => {
    const path = String(input).replace(/^\/api\/v1/, "");
    const handler = handlers.get(path);
    if (!handler) throw new Error(`Missing Premium test response for ${path}`);
    return Promise.resolve(handler());
  });
  vi.stubGlobal("fetch", fetch);
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[options.path ?? "/premium"]}>
        <PremiumPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    ...view,
    client,
    fetch,
    respond: (path: string, handler: () => Response | Promise<Response>) =>
      handlers.set(path, handler),
  };
}

function startButton() {
  return screen.getByRole("button", { name: "Start Premium" });
}

function expectLocked() {
  expect(document.querySelector(".premium-active")).not.toBeInTheDocument();
  expect(document.querySelector(".premium-offer")).toBeInTheDocument();
}

function expectPost(
  fetch: ReturnType<typeof renderPremium>["fetch"],
  path: string,
  body: unknown,
) {
  expect(fetch).toHaveBeenCalledWith(
    `/api/v1${path}`,
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify(body),
      credentials: "same-origin",
    }),
  );
}

describe("Premium design preserves the billing contract", () => {
  it("keeps the page heading, one-time disclosures and checkout-only pricing", () => {
    renderPremium();
    expect(screen.getByRole("main")).toHaveClass("premium-page");
    expect(
      screen.getByRole("heading", { level: 1, name: "AniWorth Premium" }),
    ).toBeVisible();
    expect(document.title).toBe("AniWorth Premium");
    expect(startButton()).toBeEnabled();
    const offer = document.querySelector<HTMLElement>(".premium-offer")!;
    expect(
      within(offer).getByText(
        "One payment. No automatic renewal. Secured by Stripe.",
      ),
    ).toBeVisible();
    expect(
      within(offer).getByText(
        "The exact one-time price and currency are shown securely at checkout before you pay.",
      ),
    ).toBeVisible();
    expect(offer.textContent).not.toMatch(
      /(?:[€$£]\s*\d|\d[\d.,]*\s*(?:€|\$|£|EUR|USD)|per month|per year|\/month|\/year)/i,
    );
    expect(
      screen.getByRole("link", { name: "Contact support" }),
    ).toHaveAttribute("href", "/contact");
    expectLocked();
  });

  it.each(["pending", "error"] as const)(
    "blocks checkout while the account is %s",
    async (account) => {
      const { fetch } = renderPremium({ account });
      if (account === "pending") {
        expect(screen.getByRole("status")).toHaveTextContent(
          "Checking Premium access",
        );
      } else {
        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Please refresh before continuing to payment",
        );
      }
      expect(
        screen.queryByRole("button", { name: "Start Premium" }),
      ).not.toBeInTheDocument();
      expect(
        fetch.mock.calls.some(([path]) =>
          String(path).includes("subscription-session"),
        ),
      ).toBe(false);
      expectLocked();
    },
  );

  it.each(["pending", "error"] as const)(
    "blocks checkout while access is %s",
    async (accessState) => {
      renderPremium({ accessState });
      if (accessState === "pending") {
        expect(screen.getByRole("status")).toHaveTextContent(
          "Checking Premium access",
        );
      } else {
        expect(await screen.findByRole("alert")).toHaveTextContent(
          "could not check your account or Premium access",
        );
      }
      expect(
        screen.queryByRole("button", { name: "Start Premium" }),
      ).not.toBeInTheDocument();
      expectLocked();
    },
  );

  it("explains disabled account services without offering a purchase", () => {
    renderPremium({ account: "disabled" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "account services are being configured",
    );
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Sign in or create an account" }),
    ).not.toBeInTheDocument();
    expectLocked();
  });

  it("respects explicit purchase disablement even when subscriptions are enabled", () => {
    renderPremium({
      config: {
        ...defaultConfig,
        billing: { ...defaultConfig.billing!, premiumPurchaseEnabled: false },
      },
      access: { active: false, hasSubscription: true },
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "One-time Premium purchases are temporarily unavailable",
    );
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Manage billing" }),
    ).toBeEnabled();
  });

  it("retains the subscriptionEnabled fallback for older server configuration", () => {
    renderPremium({
      config: {
        ...defaultConfig,
        billing: { subscriptionEnabled: true, donations },
      },
    });
    expect(startButton()).toBeEnabled();
  });

  it("requires sign-in and ignores anonymous cached active access", () => {
    renderPremium({ account: "signedOut", access: { active: true } });
    expect(
      screen.getByRole("link", { name: "Sign in or create an account" }),
    ).toHaveAttribute("href", "/account?next=%2Fpremium");
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Manage billing" }),
    ).not.toBeInTheDocument();
    expectLocked();
  });

  it("posts checkout once, disables it while pending and recovers from a payment error", async () => {
    const fixture = renderPremium();
    const response = deferred<Response>();
    fixture.respond("/billing/subscription-session", () => response.promise);
    fireEvent.click(startButton());
    expect(screen.getByRole("button", { name: "Redirecting…" })).toBeDisabled();
    expectPost(fixture.fetch, "/billing/subscription-session", {
      language: "en",
    });
    fireEvent.click(screen.getByRole("button", { name: "Redirecting…" }));
    expect(fixture.fetch).toHaveBeenCalledTimes(1);
    await act(async () =>
      response.resolve(unavailable("Payments are temporarily unavailable.")),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Payments are temporarily unavailable.",
    );
    expect(startButton()).toBeEnabled();
    expectLocked();
  });

  it("shows active access only for the signed-in account and preserves billing management", async () => {
    const fixture = renderPremium({ access: { active: true } });
    expect(
      screen.getByRole("heading", {
        name: "Premium is active on your account",
      }),
    ).toBeVisible();
    expect(document.querySelector(".premium-active")).toBeInTheDocument();
    expect(document.querySelector(".premium-offer")).not.toBeInTheDocument();
    expect(document.querySelector(".premium-support")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Your account" })).toHaveAttribute(
      "href",
      "/account",
    );
    const response = deferred<Response>();
    fixture.respond("/billing/portal", () => response.promise);
    fireEvent.click(screen.getByRole("button", { name: "Manage billing" }));
    expect(
      screen.getByRole("button", { name: "Opening billing…" }),
    ).toBeDisabled();
    expectPost(fixture.fetch, "/billing/portal", {});
    await act(async () => response.resolve(unavailable("Portal unavailable")));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Billing management is temporarily unavailable",
    );
    expect(
      screen.getByRole("button", { name: "Manage billing" }),
    ).toBeEnabled();
    expect(document.querySelector(".premium-active")).toBeInTheDocument();
  });

  it("requires sign-in before restoring a legacy purchase", () => {
    renderPremium({
      account: "signedOut",
      access: { active: false, legacyAvailable: true },
    });
    expect(
      screen.getByRole("link", { name: "Sign in to restore your purchase" }),
    ).toHaveAttribute("href", "/account?next=%2Fpremium");
    expect(
      screen.queryByRole("button", { name: "Restore previous purchase" }),
    ).not.toBeInTheDocument();
    expectLocked();
  });

  it("restores a legacy purchase only after the server confirms active access", async () => {
    const fixture = renderPremium({
      access: { active: false, legacyAvailable: true },
    });
    const response = deferred<Response>();
    fixture.respond("/billing/restore", () => response.promise);
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Restore previous purchase" }),
    );
    expect(screen.getByRole("button", { name: "Restoring…" })).toBeDisabled();
    expectPost(fixture.fetch, "/billing/restore", {});
    expectLocked();
    await act(async () => response.resolve(json({ active: true })));
    expect(
      await screen.findByRole("heading", {
        name: "Premium is active on your account",
      }),
    ).toBeVisible();
    expect(fixture.client.getQueryData(["/billing/access"])).toEqual({
      active: true,
    });
  });

  it("keeps an unconfirmed legacy purchase locked and offers status refresh and billing", async () => {
    const fixture = renderPremium({
      access: { active: false, legacyAvailable: true },
    });
    fixture.respond("/billing/restore", () =>
      json({ active: false, hasSubscription: true, legacyAvailable: true }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Restore previous purchase" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "No active Premium subscription was found",
    );
    expect(
      screen.getByRole("button", { name: "Refresh Premium status" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Manage billing" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    expectLocked();
  });

  it("reports restore errors without granting access or inviting a duplicate purchase", async () => {
    const fixture = renderPremium({
      access: { active: false, legacyAvailable: true },
    });
    fixture.respond("/billing/restore", () =>
      unavailable("Previous purchase could not be restored."),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Restore previous purchase" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Previous purchase could not be restored.",
    );
    expect(
      screen.getByRole("button", { name: "Restore previous purchase" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    expectLocked();
  });

  it("rejects a fabricated success URL and browser storage without verification", async () => {
    sessionStorage.setItem("aniworth.premium", "active");
    const fixture = renderPremium({ path: "/premium?stripe=success" });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No Premium access was granted",
    );
    expect(fixture.fetch).not.toHaveBeenCalled();
    expectLocked();
  });

  it("does not verify an anonymous checkout and preserves its return URL at sign-in", () => {
    const path = "/premium?stripe=success&session_id=cs_design_pending";
    const fixture = renderPremium({ account: "signedOut", path });
    expect(
      screen.getByText(
        "Sign in to the account used at checkout to verify your payment.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Sign in or create an account" }),
    ).toHaveAttribute("href", `/account?next=${encodeURIComponent(path)}`);
    expect(fixture.fetch).not.toHaveBeenCalled();
    expectLocked();
  });

  it("waits for checkout verification before granting access and clearing the return URL", async () => {
    const response = deferred<Response>();
    const fixture = renderPremium({
      path: "/premium?stripe=success&session_id=cs_design_pending",
      responses: { "/billing/verify": () => response.promise },
    });
    await waitFor(() =>
      expectPost(fixture.fetch, "/billing/verify", {
        sessionId: "cs_design_pending",
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Verifying your payment",
    );
    expect(startButton()).toBeDisabled();
    expectLocked();
    await act(async () => response.resolve(json({ active: true })));
    expect(
      await screen.findByRole("heading", {
        name: "Premium is active on your account",
      }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(/^\/premium$/),
    );
    expect(fixture.fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps a pending payment locked until a status refresh confirms access", async () => {
    const fixture = renderPremium({
      path: "/premium?stripe=success&session_id=cs_design_pending",
      responses: { "/billing/verify": () => json({ active: false }) },
    });
    expect(
      await screen.findByText(/Your payment is still being confirmed/),
    ).toBeVisible();
    expectLocked();
    expect(
      screen.queryByRole("button", { name: "Start Premium" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(/^\/premium$/),
    );
    fixture.respond("/billing/access", () => json({ active: true }));
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh Premium status" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Premium is active on your account",
      }),
    ).toBeVisible();
  });

  it("reports failed verification without trusting the success query string", async () => {
    const fixture = renderPremium({
      path: "/premium?stripe=success&session_id=cs_fabricated",
      responses: { "/billing/verify": () => unavailable("Unknown checkout") },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Payment verification is unavailable",
    );
    expectPost(fixture.fetch, "/billing/verify", {
      sessionId: "cs_fabricated",
    });
    expect(startButton()).toBeEnabled();
    expectLocked();
  });

  it.each(["cancel", "donation-cancel", "donation-success"])(
    "a %s return never grants Premium",
    (status) => {
      const fixture = renderPremium({ path: `/premium?stripe=${status}` });
      expect(screen.getByRole("status")).toHaveTextContent(
        status === "donation-success"
          ? "Thank you for supporting AniWorth."
          : status === "cancel"
            ? "Checkout cancelled — no payment was made."
            : "Contribution cancelled — no payment was made.",
      );
      expect(fixture.fetch).not.toHaveBeenCalled();
      expectLocked();
    },
  );

  it("renders only configured contribution amounts without requiring sign-in", () => {
    renderPremium({ account: "signedOut" });
    const support = document.querySelector<HTMLElement>(".premium-support")!;
    expect(
      within(support)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(donations.map((amount) => `Contribute ${amount} €`));
    for (const button of within(support).getAllByRole("button"))
      expect(button).toBeEnabled();
  });

  it.each([{ amounts: [] }, { amounts: ["6", "23"] }])(
    "uses the configured contribution list $amounts without invented defaults",
    ({ amounts }) => {
      renderPremium({
        config: { ...defaultConfig, billing: { donations: amounts } },
      });
      const support = document.querySelector<HTMLElement>(".premium-support")!;
      expect(
        within(support)
          .queryAllByRole("button")
          .map((button) => button.textContent),
      ).toEqual(amounts.map((amount) => `Contribute ${amount} €`));
      if (!amounts.length)
        expect(
          within(support).getByText(
            "Contributions are temporarily unavailable.",
          ),
        ).toBeVisible();
    },
  );

  it.each(["signedOut", "signedIn"] as const)(
    "keeps Premium usable for %s visitors when older billing config omits donations",
    (account) => {
      renderPremium({
        account,
        config: {
          ...defaultConfig,
          billing: { subscriptionEnabled: true } as Config["billing"],
        },
      });
      if (account === "signedOut") {
        expect(
          screen.getByRole("link", { name: "Sign in or create an account" }),
        ).toHaveAttribute("href", "/account?next=%2Fpremium");
        expect(
          screen.queryByRole("button", { name: "Start Premium" }),
        ).not.toBeInTheDocument();
      } else {
        expect(startButton()).toBeEnabled();
      }
      const support = document.querySelector<HTMLElement>(".premium-support")!;
      expect(within(support).queryAllByRole("button")).toHaveLength(0);
      expect(
        within(support).getByText("Contributions are temporarily unavailable."),
      ).toBeVisible();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expectLocked();
    },
  );

  it("does not invent contribution amounts when billing configuration is absent", () => {
    renderPremium({ config: { ...defaultConfig, billing: undefined } });
    expect(
      screen.queryByRole("button", { name: /^Contribute / }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Contributions are temporarily unavailable."),
    ).toBeVisible();
  });

  it.each(donations)(
    "posts the configured %s € contribution and recovers from errors without unlocking Premium",
    async (amount) => {
      const fixture = renderPremium({ account: "signedOut" });
      const response = deferred<Response>();
      fixture.respond("/billing/donation-session", () => response.promise);
      fireEvent.click(
        screen.getByRole("button", { name: `Contribute ${amount} €` }),
      );
      expectPost(fixture.fetch, "/billing/donation-session", {
        amount,
        language: "en",
      });
      const support = document.querySelector<HTMLElement>(".premium-support")!;
      for (const button of within(support).getAllByRole("button"))
        expect(button).toBeDisabled();
      expectLocked();
      await act(async () =>
        response.resolve(
          unavailable(
            "Contributions are temporarily unavailable. Please retry.",
          ),
        ),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Contributions are temporarily unavailable. Please retry.",
      );
      for (const button of within(support).getAllByRole("button"))
        expect(button).toBeEnabled();
      expect(fixture.client.getQueryData(["/billing/access"])).toEqual({
        active: false,
        hasSubscription: false,
      });
      expectLocked();
    },
  );
});
