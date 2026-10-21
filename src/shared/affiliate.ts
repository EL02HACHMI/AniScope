export interface AffiliateConfig {
  /** True when at least one commission-bearing affiliate destination is configured. */
  enabled: boolean;
  /** Public Associates tag. It is not a secret: it appears in outbound links. */
  amazonTag: string | null;
  amazonDomain: string;
}

export const DEFAULT_AMAZON_DOMAIN = "www.amazon.com";
/**
 * Amazon storefronts only. The explicit multi-label suffixes keep a
 * misconfigured host such as `amazon.example.com` from becoming a link.
 */
export const AMAZON_DOMAIN_PATTERN =
  /^(?:www\.)?amazon\.(?:com|co\.uk|co\.jp|com\.au|com\.br|com\.mx|com\.tr|com\.be|[a-z]{2})$/i;

export function safeAmazonDomain(value: string | undefined) {
  const domain = (value || DEFAULT_AMAZON_DOMAIN)
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "");
  return AMAZON_DOMAIN_PATTERN.test(domain)
    ? domain
    : DEFAULT_AMAZON_DOMAIN;
}

/** Builds a normal Amazon search URL, with the Associates tag when configured. */
export function amazonSearchUrl(
  title: string,
  config?: Partial<AffiliateConfig> | null,
) {
  const url = new URL(
    `https://${safeAmazonDomain(config?.amazonDomain)}/s`,
  );
  url.searchParams.set("k", title.trim());
  const tag = config?.amazonTag?.trim();
  if (tag) url.searchParams.set("tag", tag);
  return url.toString();
}

/** Official Crunchyroll search; this is not an affiliate destination by default. */
export function crunchyrollSearchUrl(title: string) {
  const url = new URL("https://www.crunchyroll.com/search");
  url.searchParams.set("q", title.trim());
  return url.toString();
}
