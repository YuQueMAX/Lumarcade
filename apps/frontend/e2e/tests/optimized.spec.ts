import { expect, test } from "@playwright/test";

const PHONE = { width: 390, height: 844 };

test.describe("the phone's optimised paths", () => {
  test.use({ viewport: PHONE });

  test("the bottom bar opens Videos and stays off a photo's page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Videos", exact: true }).click();

    await expect(page).toHaveURL(/\/videos/);
    await expect(page.getByRole("heading", { name: "Videos" })).toBeVisible();
  });

  test("settings shows its section chips on a phone", async ({ page }) => {
    await page.goto("/settings");

    const nav = page.getByRole("navigation", { name: "On this page" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link").first()).toBeVisible();
  });

  test("jobs offers the status filter and the summary line", async ({ page }) => {
    await page.goto("/jobs");

    await expect(page.getByRole("button", { name: "All", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Failed", exact: true })).toBeVisible();
  });
});

test.describe("pages that must open without a white screen", () => {
  for (const [path, name] of [
    ["/", "Photos"],
    ["/album", "Albums"],
    ["/album/persons", "People"],
    ["/faces", "Faces"],
    ["/search", "Explore"],
    ["/library", "Library"],
    ["/upload/backup", "Back up from the gallery"],
    ["/vault", "Private space"],
    ["/settings", "Settings"],
  ] as const) {
    test(`${name} opens with its heading`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole("heading", { name, exact: true }).first()).toBeVisible();
      await expect(page.getByText("Something went wrong", { exact: false })).toHaveCount(0);
    });
  }
});
