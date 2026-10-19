# Deployment repair — 2026-10-19

Verdict: **READY WITH WARNINGS** for deploying this revision. Live payment and AI configuration still require verification on the target service.

## Confirmed failures and corrections

- The previous main-branch GitHub run `39236624412` failed TypeScript checks: legacy `fr`/`ar` test inputs contradicted the English-only contract, and the Premium test imported a nonexistent `baseUrl`. These errors are corrected without restoring the retired language interface.
- Build generates Prisma before compilation. Render explicitly installs build dependencies. Catalogue availability and optional local-model downloads no longer block the normal deployment build. Explicit SEO preparation keeps existing entries on provider failure; `SEO_PREPARE_REQUIRED=true` retains strict behavior when requested.
- Direct production requests to `/premium`, `/support` and `/memory-search` resolve correctly. HTML tests use the current English canonical URL.
- The English-output guard no longer rejects ordinary English anime vocabulary or original multilingual evidence. Generated narrative remains checked; this heuristic is not a complete linguistic classifier. Analysis cache versions were increased.
- Audience charts remain visible after AI generation. Their positive bucket is labeled as ratings of at least 7/10 rather than fabricated positive written reviews. Removed the empty editorial placeholder.
- A success query parameter or browser storage can no longer grant Premium. The server verifies Stripe checkout, the browser that initiated it, the customer, the configured price and current subscription status. Paid analysis endpoints enforce this check. Billing management uses Stripe's actual customer portal.
- Runtime artifacts and secrets remain excluded. The example AI key is blank. No dependencies, historical documents or user data were indiscriminately deleted.

## Verification and boundaries

- `npm run build`: passed (Prisma generation, both TypeScript targets, Vite build).
- `npm run typecheck` and `npm run lint`: passed.
- `npm test`: 137 passed; six database tests skipped in that run.
- `npm run test:db`: migrations applied to an isolated local PostgreSQL instance; **143 passed**, including the six database tests.
- `npm run test:html`: passed using compiled application code and controlled catalogue fixtures; checks actual rendered source-review text, canonical metadata, JSON-LD, English behavior and true 404s.
- `npm run test:production`: passed against a real local compiled server, including health/readiness, public routes, robots and sitemap. External providers and paid translation were disabled deliberately.
- `npm run test:e2e:offline`: **32 passed**. Browser tests use the compiled client and intercepted fixture responses. They verify visible provenance, charts, source links, responsive layouts, search journeys and Premium failure/success UI. They do **not** prove a real provider, OpenAI response or Stripe payment succeeded.
- `npm run seo:prepare` with all catalogue providers disabled: exit 0, zero new titles, 32 existing entries preserved.
- Stripe SDK responses and AI outputs in unit tests are mocked. No live charge, subscription purchase or paid generation was performed. No new real audience reviews were collected by this repair.
- Local detailed logs are in ignored `.local/deployment-*.log`; CI runs the same checks and retains browser traces on failure.

## Render configuration to confirm

1. Use Node 24, build `npm ci --include=dev && npm run build`, start `npm start`, readiness `/health/ready`. If configured manually in Render, update the dashboard: changes to `render.yaml` do not necessarily overwrite an existing manual service.
2. `PUBLIC_URL` must be the public HTTPS origin and `CORS_ORIGIN` must match. Keep API secrets server-side. Configure `AI_API_KEY`, the intended model and provider; verify quota with an intentional real generation after deployment.
3. Configure the Stripe secret, Premium recurring price and optional donation prices in the same test/live mode. Enable the Stripe billing portal. Configure the signed webhook endpoint `/api/v1/billing/webhook` if using webhook notifications. Run `npm run stripe:check` in the target environment to verify configured prices without purchasing anything.
4. Complete one Stripe test-mode checkout and portal visit in the same browser before accepting live subscriptions. This release has no account recovery: access is browser-cookie based, expires after 30 days, and does not transfer to another browser. Clearing cookies or expiration requires support; do not market cross-device access or automatic recovery.
5. Real catalogue/review availability, provider permissions, persistence and production capacity remain deployment responsibilities. The fixture suite is not evidence of live API availability. No provider permission was newly granted by this repair.
6. Confirm the pushed revision actually deploys on Render. A local green build or GitHub push alone does not prove a successful remote rollout.
