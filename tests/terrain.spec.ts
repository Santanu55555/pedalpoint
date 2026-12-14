import { test, expect } from "@playwright/test";

test("terrain previews are independent of page scrolling and pause one another", async ({
  page,
}) => {
  await page.goto("/#films");
  const section = page.getByRole("region", { name: "Shop by terrain" });
  await expect(section.getByRole("article")).toHaveCount(3);
  for (const name of ["Road", "Mountain", "Hybrid"]) {
    await expect(
      section.getByRole("link", { name: new RegExp("^" + name) }),
    ).toHaveAttribute("href", "/shop?type=" + name);
  }
  await section.getByRole("button", { name: "Play road preview" }).click();
  await expect(
    section.getByRole("button", { name: "Pause road preview" }),
  ).toBeVisible();
  await section.getByRole("button", { name: "Play mountain preview" }).click();
  await expect(
    section.getByRole("button", { name: "Pause mountain preview" }),
  ).toBeVisible();
  await expect(
    section.getByRole("button", { name: "Play road preview" }),
  ).toBeVisible();
  await page
    .getByRole("heading", { name: "Staff picks" })
    .scrollIntoViewIfNeeded();
  await page.keyboard.press("End");
  await expect(section.getByRole("button", { name: /^Pause/ })).toHaveCount(0);
});

test("small screens can reach terrain and see matching bikes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("link", { name: "Shop by terrain" }).click();
  await expect(
    page.getByRole("heading", { name: "Shop by terrain" }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: "Kids’ bikes" })).toHaveAttribute(
    "href",
    "/shop?type=Kids",
  );
  await page.goto("/finder");
  await page.getByRole("button", { name: "Find my bikes" }).click();
  const matches = page.getByRole("heading", {
    name: /Catalog matches|AI picks/,
  });
  await expect(matches).toBeFocused();
  await expect(matches).toBeInViewport();
});
