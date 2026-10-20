import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  accountLink,
  accountReturnPath,
  resetAccountQueries,
} from "../src/auth";

describe("account navigation and privacy", () => {
  it("preserves a Stripe return only as an internal Premium URL", () => {
    const target = "/premium?stripe=success&session_id=cs_test_fixture";
    expect(accountReturnPath(target)).toBe(target);
    expect(accountLink(target)).toBe(
      "/account?next=" + encodeURIComponent(target),
    );
    expect(accountReturnPath("/anime/one-punch-man-30276")).toBe(
      "/anime/one-punch-man-30276",
    );
    for (const invalid of [
      null,
      "https://attacker.test",
      "//attacker.test/premium",
      "/\\attacker.test",
      "/account?next=https://attacker.test",
      "/premium\r\nLocation: https://attacker.test",
    ])
      expect(accountReturnPath(invalid)).toBe("/premium");
  });

  it("removes entitlement, payment and personalized data when an account changes", async () => {
    const client = new QueryClient();
    client.setQueryData(["/config"], { authEnabled: true });
    client.setQueryData(["/auth/me"], { id: "old_account" });
    const privateKeys = [
      ["/billing/access"],
      ["verify-checkout", "old_account", "cs_test_fixture"],
      ["watch-guide", "anime:1", "en"],
      ["/anime/anilist:1/editorial"],
    ];
    privateKeys.forEach((key) =>
      client.setQueryData(key, { confidential: true }),
    );
    await resetAccountQueries(client);
    privateKeys.forEach((key) =>
      expect(client.getQueryData(key)).toBeUndefined(),
    );
    expect(client.getQueryData(["/config"])).toEqual({ authEnabled: true });
    expect(client.getQueryData(["/auth/me"])).toEqual({ id: "old_account" });
    client.clear();
  });
});
