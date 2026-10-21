import { useQuery } from "@tanstack/react-query";
import type { AffiliateConfig } from "./shared/affiliate";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch("/api/v1" + path, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(
      response.status,
      data.error?.message || "Service indisponible.",
      data.error?.code || "ERROR",
    );
  return data;
}
export function useAPI<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api<T>(path, { signal }),
    enabled,
    staleTime: 60000,
    retry: (count, error) =>
      !path.includes("/localization") &&
      error instanceof ApiError &&
      error.status >= 500 &&
      count < 1 &&
      ![
        "ALL_PROVIDERS_UNAVAILABLE",
        "PROVIDER_NETWORK",
        "PROVIDER_BUSY",
        "PROVIDER_RATE_LIMIT",
      ].includes(error.code),
  });
}
export interface Config {
  authEnabled: boolean;
  billing?: { premiumPurchaseEnabled?: boolean; subscriptionEnabled?: boolean; donations: string[] };
  aiEnabled: boolean;
  aiProvider?: "local" | "disabled" | "openai-compatible" | "ollama";
  memoryAiEnabled?: boolean;
  translationEnabled?: boolean;
  affiliate?: AffiliateConfig;
  analytics?: { measurementId: string | null };
  contactEmail: string;
  genres: string[];
}
