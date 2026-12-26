import { test, expect } from "@playwright/test";

test("browse, filter, ancestry, ownership persistence and offspring", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".monster-card")).toHaveCount(30);
  await page.getByLabel("Search monsters", { exact: true }).fill("goonache");
  await expect(page.locator(".monster-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Explore Goonache Goodie", exact: true })
    .click();
  await expect(page.locator(".detail-title h1")).toContainText(
    "Goonache Goodie",
  );
  await expect(page.locator(".tree-canvas")).toContainText("Fromage Fray");
  await page.getByRole("button", { name: "Add owned copy" }).click();
  await expect(page.locator(".count-control")).toContainText("1 owned");
  await page.reload();
  await expect(page.locator(".count-control")).toContainText("1 owned");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(
    page.getByRole("button", { name: "On your wishlist" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /What it can become/ }).click();
  await expect(page.locator(".offspring-card").first()).toBeVisible();
  await page.goto("/#shell-slime");
  await page
    .getByRole("button", { name: "Show all concrete combinations" })
    .first()
    .click();
  await expect(page.locator(".pair-row").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("global search works from details, by keyboard, and on a phone", async ({
  page,
}) => {
  await page.goto("/#prism-peacock");
  const search = page.getByRole("combobox", { name: "Search all monsters" });
  await expect(search).toBeVisible();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await search.fill("slime");
  await expect(page.getByRole("option").first()).toContainText("Slime");
  await search.press("ArrowDown");
  await expect(search).toHaveAttribute(
    "aria-activedescendant",
    "global-result-1",
  );
  await search.press("ArrowUp");
  await search.press("Enter");
  await expect(page.locator(".detail-title h1")).toContainText("Slime");
  await search.fill("#003");
  await page.getByRole("option", { name: /Shell Slime/ }).click();
  await expect(page.locator(".detail-title h1")).toContainText("Shell Slime");
  await page.setViewportSize({ width: 390, height: 844 });
  await search.fill("goonache");
  await page.getByRole("option", { name: /Goonache Goodie/ }).click();
  await expect(page.locator(".detail-title h1")).toContainText(
    "Goonache Goodie",
  );
  await search.fill("zzzzzzzzzz");
  await expect(page.getByRole("status")).toContainText("No monsters found");
  await search.press("Escape");
  await expect(search).toHaveAttribute("aria-expanded", "false");
  await search.fill("slime");
  await page.getByRole("button", { name: /Show all .* in the atlas/ }).click();
  await expect(page.getByLabel("Search monsters", { exact: true })).toHaveValue(
    "slime",
  );
  await expect(page.locator(".monster-card").first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("scouting map annotations persist, backups export and restore", async ({
  page,
}) => {
  await page.goto("/#slime");
  await page.getByRole("tab", { name: /Scouting & maps/ }).click();
  const card = page.locator(".location-card").first();
  await expect(card).toContainText("Terrestria");
  await card.getByRole("button", { name: "Add personal pin" }).click();
  await card.getByLabel("Pin label").fill("My slime spot");
  const image = card.locator(".map-image");
  await expect(image.locator("img")).toBeVisible();
  await image.click({ position: { x: 100, y: 100 } });
  await expect(card.locator(".pin-list")).toContainText("My slime spot");
  const downloadPromise = page.waitForEvent("download");
  await page.getByTitle("Export collection, wishlist and map notes").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("monster-atlas-backup.json");
  const path = await download.path();
  await page.reload();
  await page.getByRole("tab", { name: /Scouting & maps/ }).click();
  await expect(page.locator(".pin-list").first()).toContainText(
    "My slime spot",
  );
  await page.getByRole("button", { name: "Delete pin 1" }).click();
  await expect(page.locator(".map-pin")).toHaveCount(0);
  page.on("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles(path);
  await expect(page.locator(".notice")).toContainText("Backup restored");
  await expect(page.locator(".pin-list").first()).toContainText(
    "My slime spot",
  );
});

test("grandparent tree and mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#prism-peacock");
  await expect(page.locator(".tree-canvas")).toContainText(
    "Intermediate parent",
  );
  await expect(page.locator(".gp-pair")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "/tmp/dqm-mobile.png", fullPage: true });
  await page.goto("/");
  await expect(page.locator(".monster-card")).toHaveCount(30);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("desktop portraits load locally and no runtime external requests", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const external = [];
  page.on("request", (r) => {
    if (
      !r.url().startsWith("http://127.0.0.1:5187") &&
      !r.url().startsWith("data:")
    )
      external.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator(".monster-card")).toHaveCount(30);
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".monster-card img")]
      .slice(0, 10)
      .every((i) => i.complete && i.naturalWidth > 0),
  );
  await page.screenshot({ path: "/tmp/dqm-desktop.png" });
  expect(external).toEqual([]);
});
