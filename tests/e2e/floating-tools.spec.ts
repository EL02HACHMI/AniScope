import { test, expect } from "./harness";

test("floating tools can be dragged without opening their tool by accident", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
  await page.goto("/?lang=en");
  const story = page.locator('.float-tool[data-key="story"]');
  await expect(story).toBeVisible();
  await expect(page.locator(".floating-tools")).toHaveAttribute(
    "data-physics",
    "true",
  );

  const before = await story.evaluate((element) => element.style.transform);
  const box = await story.boundingBox();
  if (!box) throw new Error("Story tool has no bounding box");
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 80, startY + 48, { steps: 8 });
  const during = await story.evaluate((element) => element.style.transform);
  const x = (transform: string) => {
    const match = /translate3d\((-?[\d.]+)px/.exec(transform);
    return match ? Number(match[1]) : Number.NaN;
  };
  expect(x(during)).toBeLessThan(x(before) - 20);
  await page.mouse.up();

  await expect
    .poll(() => story.evaluate((element) => element.style.transform))
    .not.toBe(before);
  await expect(page.locator(".fun-dialog")).toHaveCount(0);

  await page.waitForTimeout(120);
  const live = await story.boundingBox();
  if (!live) throw new Error("Story tool disappeared after release");
  await page.mouse.click(live.x + live.width / 2, live.y + live.height / 2);
  const dialog = page.locator(".fun-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator(".fun-dialog-close").click();
  await expect(dialog).not.toBeVisible();
});

test("floating physics pauses while a tool dialog is open", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
  await page.goto("/?lang=en");
  const story = page.locator('.float-tool[data-key="story"]');
  const memory = page.locator('.float-tool[data-key="memory"]');
  await expect(story).toBeVisible();
  await story.click({ force: true });
  const dialog = page.locator(".fun-dialog");
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(120);

  const before = await memory.evaluate((element) => element.style.transform);
  await page.waitForTimeout(300);
  expect(await memory.evaluate((element) => element.style.transform)).toBe(
    before,
  );

  await dialog.locator(".fun-dialog-close").click();
  await expect(dialog).not.toBeVisible();
});

test("reduced motion keeps the tools still and keyboard activation works", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
  await page.goto("/?lang=en");
  const tools = page.locator(".floating-tools");
  await expect(tools).toHaveAttribute("data-motion", "reduced");
  const memory = page.locator('.float-tool[data-key="memory"]');
  await expect(memory).toBeVisible();
  const before = await memory.evaluate((element) => element.style.transform);
  await page.waitForTimeout(350);
  expect(await memory.evaluate((element) => element.style.transform)).toBe(
    before,
  );

  await memory.focus();
  await page.keyboard.press("Enter");
  const dialog = page.locator(".fun-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator(".fun-dialog-close").click();
  await expect(dialog).not.toBeVisible();
});
