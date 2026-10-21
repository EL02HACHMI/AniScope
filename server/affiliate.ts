import { env } from "./config.js";
import {
  safeAmazonDomain,
  type AffiliateConfig,
} from "../src/shared/affiliate.js";

/**
 * Public affiliate settings. Only the Associates tag and the storefront domain
 * are exposed; API credentials and billing secrets never leave the server.
 */
export function affiliateConfig(): AffiliateConfig {
  return {
    enabled: Boolean(env.AFFILIATE_AMAZON_TAG),
    amazonTag: env.AFFILIATE_AMAZON_TAG || null,
    amazonDomain: safeAmazonDomain(env.AFFILIATE_AMAZON_DOMAIN),
  };
}
