import { expect, test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`market ticker loads the expected artwork with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const requestedImages: string[] = [];
    page.on("request", request => {
      if (request.resourceType() === "image") requestedImages.push(request.url());
    });
    await page.route("https://aurumrates.com/api/v1/spot", route => route.abort());
    await page.clock.install({ time: new Date("2026-12-01T12:00:00Z") });
    await page.clock.pauseAt(new Date("2026-12-01T12:00:10Z"));
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const status = page.locator(".precious-metal-quote").first().getByRole("status");
    const image = status.locator("img");
    await expect(status).toContainText("Loading Gold price");
    await expect(image).toHaveJSProperty("complete", true);
    const selected = () => image.evaluate((img: HTMLImageElement) => img.currentSrc);
    await expect.poll(selected).toContain("patriot-still.webp");
    await page.clock.fastForward(500);
    await expect.poll(selected).toContain(reducedMotion === "reduce" ? "patriot-still.webp" : "patriot-inline.webp");
    await image.evaluate((img: HTMLImageElement) => img.decode());
    expect(requestedImages.some(url => url.includes("PatriotAnimation"))).toBe(false);
    if (reducedMotion === "reduce") expect(requestedImages.some(url => url.includes("patriot-inline"))).toBe(false);
  });
}
