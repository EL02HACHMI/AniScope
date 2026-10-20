import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

// Real HTTP only. Fresh browser cache per sample; no request interception.
const base = process.env.PERF_URL || "http://127.0.0.1:4317";
const label = process.env.PERF_LABEL || "local";
const output = resolve(".local/performance", label);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const results: unknown[] = [];
try {
  const widths = process.env.PERF_WIDTHS
    ? process.env.PERF_WIDTHS.split(",").map(Number)
    : [1440, 390];
  for (const width of widths) {
    const paths = process.env.PERF_HOME_ONLY === "true" ? ["/"] : [
      "/",
      "/anime/tenrai:30276",
      "/search?q=one%20punch%20man",
    ];
    for (const path of paths) {
      const repetitions = path === "/" ? 3 : 1;
      for (let run = 1; run <= repetitions; run++) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();
        const session = await context.newCDPSession(page);
        await session.send("Network.enable");
        await session.send("Network.setCacheDisabled", { cacheDisabled: true });
        await session.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 40,
          downloadThroughput: 1250000,
          uploadThroughput: 625000,
        });
        await session.send("Emulation.setCPUThrottlingRate", {
          rate: width < 500 ? 4 : 1,
        });
        const requests = new Map<
          string,
          {
            url: string;
            type: string;
            status?: number;
            bytes: number;
            protocol?: string;
            cache?: string;
            encoding?: string;
            timing?: string;
          }
        >();
        session.on("Network.requestWillBeSent", (e) =>
          requests.set(e.requestId, {
            url: e.request.url,
            type: e.type || "Other",
            bytes: 0,
          }),
        );
        session.on("Network.responseReceived", (e) => {
          const request = requests.get(e.requestId);
          if (request)
            Object.assign(request, {
              status: e.response.status,
              protocol: e.response.protocol,
              cache:
                e.response.headers["cache-control"] ||
                e.response.headers["Cache-Control"],
              encoding:
                e.response.headers["content-encoding"] ||
                e.response.headers["Content-Encoding"],
              timing:
                e.response.headers["server-timing"] ||
                e.response.headers["Server-Timing"],
            });
        });
        session.on("Network.loadingFinished", (e) => {
          const request = requests.get(e.requestId);
          if (request) request.bytes = e.encodedDataLength;
        });
        await page.addInitScript(() => {
          const metrics = {
            lcp: 0,
            cls: 0,
            longTasks: [] as { start: number; duration: number }[],
          };
          Object.assign(window, { __perf: metrics });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              metrics.lcp = entry.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const shift = entry as PerformanceEntry & {
                hadRecentInput: boolean;
                value: number;
              };
              if (!shift.hadRecentInput) metrics.cls += shift.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries())
              metrics.longTasks.push({
                start: entry.startTime,
                duration: entry.duration,
              });
          }).observe({ type: "longtask", buffered: true });
        });
        try {
          await page.goto(base + path, { waitUntil: "load", timeout: 90000 });
          await page.waitForTimeout(5000);
          const metrics = await page.evaluate(() => {
            const navigation = performance.getEntriesByType(
              "navigation",
            )[0] as PerformanceNavigationTiming;
            const observed = (
              window as unknown as {
                __perf: {
                  lcp: number;
                  cls: number;
                  longTasks: { start: number; duration: number }[];
                };
              }
            ).__perf;
            const fcp =
              performance.getEntriesByName("first-contentful-paint")[0]
                ?.startTime || 0;
            return {
              fcp,
              lcp: observed.lcp,
              cls: observed.cls,
              ttfb: navigation.responseStart - navigation.requestStart,
              // Explicit observation window, not Lighthouse's TBT/TTI algorithm.
              blockingTimeObserved: observed.longTasks
                .filter((t) => t.start >= fcp)
                .reduce((sum, t) => sum + Math.max(0, t.duration - 50), 0),
              overflow: document.documentElement.scrollWidth - innerWidth,
              images: [...document.images].map((img) => ({
                src: img.currentSrc,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
                width: img.width,
                height: img.height,
                loading: img.loading,
                visible:
                  img.getBoundingClientRect().top < innerHeight &&
                  img.getBoundingClientRect().bottom > 0,
              })),
            };
          });
          const resources = [...requests.values()];
          const result = {
            path,
            finalURL: page.url(),
            width,
            run,
            ...metrics,
            requests: resources.length,
            transferredBytes: resources.reduce((n, r) => n + r.bytes, 0),
            imageBytes: resources
              .filter((r) => r.type === "Image")
              .reduce((n, r) => n + r.bytes, 0),
            resources,
          };
          results.push(result);
          if (run === 1)
            await page.screenshot({
              path: resolve(
                output,
                `${path === "/" ? "home" : path.startsWith("/anime") ? "detail" : "search"}-${width}.png`,
              ),
            });
          console.log(
            JSON.stringify({
              path,
              width,
              run,
              transferredBytes: result.transferredBytes,
              imageBytes: result.imageBytes,
              requests: result.requests,
              fcp: metrics.fcp,
              lcp: metrics.lcp,
              ttfb: metrics.ttfb,
            }),
          );
        } catch (error) {
          results.push({
            path,
            width,
            run,
            error:
              error instanceof Error ? error.message : "measurement failed",
          });
        }
        await context.close();
        await writeFile(
          resolve(output, "results.json"),
          JSON.stringify(
            {
              measuredAt: new Date().toISOString(),
              base,
              conditions:
                "Chromium, cold browser cache, DPR 1, 10 Mbps down/5 Mbps up, 40 ms latency; mobile 4x CPU, desktop 1x; load + 5 s; real upstream APIs, no fixtures. Home 3 repetitions, other pages 1. Server cache shared across visits.",
              results,
            },
            null,
            2,
          ),
        );
      }
    }
  }
} finally {
  await browser.close();
}
