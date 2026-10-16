import { createPublicMALProvider } from "../jikan/index.js";
import { env } from "../../../server/config.js";
export const tenrai = createPublicMALProvider({
  name: "tenrai",
  label: "Tenrai",
  baseURL: "https://api.tenrai.org/v1",
  interval: env.TENRAI_MIN_INTERVAL_MS,
  enabled: () => env.TENRAI_ENABLED,
  reviewsEnabled: () => env.TENRAI_REVIEWS_ENABLED,
});
