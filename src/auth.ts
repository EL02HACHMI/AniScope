import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { api, ApiError, useAPI, type Config } from "./api";

export interface AccountUser {
  id: string;
  name: string;
  email: string;
}

export interface PremiumAccess {
  active: boolean;
  authenticated?: boolean;
  hasSubscription?: boolean;
  authenticationRequired?: boolean;
  legacyAvailable?: boolean;
}

/** Only return to an internal Premium or anime page after authentication. */
export function accountReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || /[\\\r\n]/.test(value))
    return "/premium";
  try {
    const url = new URL(value, "https://aniworth.invalid");
    if (url.origin !== "https://aniworth.invalid") return "/premium";
    if (url.pathname !== "/premium" && !/^\/anime\/[^/]+$/.test(url.pathname))
      return "/premium";
    return url.pathname + url.search;
  } catch {
    return "/premium";
  }
}

export function accountLink(next = "/premium") {
  return "/account?next=" + encodeURIComponent(accountReturnPath(next));
}

export async function resetAccountQueries(client: QueryClient) {
  // Personal recommendations and checkout state must not survive an account
  // switch. Keep only the shared, non-personal configuration and auth query.
  const predicate = (query: { queryKey: readonly unknown[] }) =>
    query.queryKey[0] !== "/config" && query.queryKey[0] !== "/auth/me";
  await client.cancelQueries({ predicate });
  client.removeQueries({ predicate });
}

export function useAccount() {
  const client = useQueryClient();
  const config = useAPI<Config>("/config");
  const enabled = config.data?.authEnabled === true;
  const [busy, setBusy] = useState(false);
  const session = useQuery({
    queryKey: ["/auth/me"],
    queryFn: async ({ signal }) => {
      try {
        return await api<AccountUser>("/auth/me", { signal });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    enabled,
    staleTime: 30_000,
    retry: false,
  });

  async function authenticate(
    mode: "login" | "register",
    input: { email: string; password: string; name?: string },
  ) {
    setBusy(true);
    try {
      await client.cancelQueries({ queryKey: ["/auth/me"] });
      const user = await api<AccountUser>(`/auth/${mode}`, {
        method: "POST",
        body: JSON.stringify(input),
      });
      await resetAccountQueries(client);
      client.setQueryData(["/auth/me"], user);
      return user;
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      await client.cancelQueries({ queryKey: ["/auth/me"] });
      await resetAccountQueries(client);
      client.setQueryData(["/auth/me"], null);
    } finally {
      setBusy(false);
    }
  }

  return {
    enabled,
    config,
    user: enabled ? session.data : null,
    pending: config.isPending || (enabled && session.isPending),
    error: config.error || (enabled ? session.error : null),
    busy,
    authenticate,
    logout,
    refresh: () => session.refetch(),
  };
}
