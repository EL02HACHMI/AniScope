import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPulseShareSVG } from "../src/PulseInteractions";
import { aniwaPosts } from "../src/shared/aniwa";

// Run: npx --no-install tsx scripts/generate-pulse-share-cards.ts
// Requires local Chromium and Python/Pillow, also used by optimize-assets.py.
if (
  process.platform === "win32" &&
  !process.env.PLAYWRIGHT_BROWSERS_PATH &&
  process.env.USERPROFILE
) {
  const installed = resolve(
    process.env.USERPROFILE,
    "AppData",
    "Local",
    "ms-playwright",
  );
  if (existsSync(installed)) process.env.PLAYWRIGHT_BROWSERS_PATH = installed;
}

function optimizePNG(screenshot: Buffer) {
  // A small palette keeps the gradient cards compact without changing their layout.
  const result = spawnSync(
    "python",
    [
      "-c",
      [
        "import io, sys",
        "from PIL import Image",
        "image = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')",
        "image = image.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)",
        "image.save(sys.stdout.buffer, format='PNG', optimize=True)",
      ].join("\n"),
    ],
    {
      input: screenshot,
      maxBuffer: 10 * 1024 * 1024,
      timeout: 30_000,
      windowsHide: true,
    },
  );
  if (result.error) throw result.error;
  assert.equal(
    result.status,
    0,
    `PNG optimization failed: ${result.stderr.toString()}`,
  );
  return result.stdout;
}

const { chromium } = await import("@playwright/test");
const outputDirectory = fileURLToPath(
  new URL("../public/pulse/shares/", import.meta.url),
);
const width = 1200;
const height = 630;
const expectedPosts = aniwaPosts.length;
assert.ok(expectedPosts >= 29, "Expected the complete Anime Pulse catalogue");
assert.equal(
  new Set(aniwaPosts.map((post) => post.slug)).size,
  expectedPosts,
  "Post slugs must be unique",
);
for (const { slug } of aniwaPosts)
  assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    offline: true,
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) => route.abort());
  const page = await context.newPage();
  for (const { slug, title } of aniwaPosts) {
    const svg = createPulseShareSVG(
      title,
      `https://aniworth.com/pulse/${slug}`,
    );
    await page.setContent(svg);
    await page.addStyleTag({
      content: "html, body { margin: 0; padding: 0; } svg { display: block; }",
    });
    await page.evaluate(() => document.fonts.ready);
    const png = optimizePNG(
      await page.screenshot({ type: "png", animations: "disabled" }),
    );
    await writeFile(resolve(outputDirectory, `${slug}.png`), png);
    console.log(
      `Generated public/pulse/shares/${slug}.png (${png.length.toLocaleString("en-US")} bytes)`,
    );
  }

  const files = (await readdir(outputDirectory)).filter((file) =>
    file.endsWith(".png"),
  );
  assert.equal(
    files.length,
    expectedPosts,
    `Expected exactly ${expectedPosts} PNG share cards`,
  );
  let totalBytes = 0;
  for (const { slug } of aniwaPosts) {
    const filename = `${slug}.png`;
    assert.ok(files.includes(filename), `Missing ${filename}`);
    const png = await readFile(resolve(outputDirectory, filename));
    assert.equal(
      png.subarray(0, 8).toString("hex"),
      "89504e470d0a1a0a",
      `${filename}: invalid PNG`,
    );
    assert.equal(
      png.readUInt32BE(16),
      width,
      `${filename}: incorrect PNG width`,
    );
    assert.equal(
      png.readUInt32BE(20),
      height,
      `${filename}: incorrect PNG height`,
    );
    const dimensions = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, png.toString("base64"));
    assert.deepEqual(
      dimensions,
      { width, height },
      `${filename}: incorrect natural size`,
    );
    totalBytes += png.length;
  }
  assert.ok(
    totalBytes < 1.9 * 1024 * 1024,
    "Share cards exceed the 1.9 MiB asset budget",
  );
  console.log(
    `Validated all ${expectedPosts} PNGs at ${width}x${height}; total ${totalBytes.toLocaleString("en-US")} bytes (${(totalBytes / 1024 / 1024).toFixed(2)} MiB).`,
  );
} finally {
  await browser.close();
}
