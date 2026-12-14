import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("a shopper finds a frame and orders it", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Rider");
  await page
    .getByLabel("Email", { exact: true })
    .fill(randomUUID() + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill(randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/account/);
  await page.goto("/product/2");
  await page.getByLabel("Height in cm").fill("170");
  await expect(page.getByText("Suggested frame: M")).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Checkout" }).click();
  await page.getByLabel("House and street").fill("123 Test Lane");
  await page.getByLabel("City", { exact: true }).fill("Bengaluru");
  await page.getByLabel("Pincode", { exact: true }).fill("999999");
  await expect(page.getByText(/Cycle delivery unavailable/)).toBeVisible();
  await page.getByLabel("Pincode", { exact: true }).fill("560001");
  await page.getByRole("button", { name: "Simulate payment" }).click();
  await expect(page.getByText("Order confirmed")).toBeVisible();
});
