import { test, expect, APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
const api = (r: APIRequestContext, action: string, data: object = {}) =>
  r.post("/api/store", { data: { action, ...data } });
async function signup(r: APIRequestContext) {
  const info = {
    email: randomUUID() + "@example.test",
    name: "Test shopper",
    password: randomUUID(),
  };
  expect((await api(r, "signup", info)).ok()).toBeTruthy();
  return info;
}
async function admin(r: APIRequestContext) {
  expect(
    (
      await api(r, "login", {
        email: "admin@pedalpoint.test",
        password: process.env.PP_TEST_PASS,
      })
    ).ok(),
  ).toBeTruthy();
}
const purchase = {
  pin: "560001",
  address: "123 Example Lane, Bengaluru",
  expected: 26990,
  service: false,
};
test("catalog, sizing and in-stock matches", async ({ request: r }) => {
  const html = await (await r.get("/shop?type=All")).text();
  expect(html.match(/class="card"/g)).toHaveLength(35);
  expect(html).toContain("Aero Shell");
  const detail = await (await r.get("/product/1?frame=M")).text();
  expect(detail).toContain("Suggested frame: M");
  expect(detail).toMatch(/aria-pressed="true"[^>]*>M<\/button>/);
  const response = await api(r, "recommend", {
    cm: 170,
    budget: 25000,
    use: "Hybrid",
  });
  const { matches } = await response.json();
  expect(matches).toHaveLength(2);
  expect(matches[0].reason).toContain("Available in M");
  expect(
    (
      await (
        await api(r, "recommend", { cm: 170, budget: 5, use: "Road" })
      ).json()
    ).matches,
  ).toEqual([]);
});
test("protected pages, export permissions and admin checks", async ({
  request: r,
}) => {
  expect((await r.get("/cart", { maxRedirects: 0 })).status()).toBe(307);
  expect((await r.get("/api/stratiq")).status()).toBe(403);
  await signup(r);
  expect((await api(r, "pin", { pin: "555555" })).status()).toBe(403);
  expect((await r.get("/api/ride-signals")).status()).toBe(403);
  expect(await (await r.get("/admin")).text()).not.toContain("Add product");
});
test("empty cart and unavailable quantities rejected", async ({
  request: r,
}) => {
  await signup(r);
  expect((await api(r, "checkout", purchase)).status()).toBe(400);
  expect((await api(r, "cart", { variant: 1, delta: 9 })).status()).toBe(400);
});
test("helmet variant retained across login and mixed cart blocked outside area", async ({
  request: r,
}) => {
  const account = await signup(r);
  expect((await api(r, "cart", { variant: 87, delta: 1 })).ok()).toBeTruthy();
  await api(r, "logout");
  await api(r, "login", account);
  expect(await (await r.get("/cart")).text()).toContain("Aero Shell");
  expect((await api(r, "cart", { variant: 3, delta: 1 })).ok()).toBeTruthy();
  const res = await api(r, "checkout", {
    ...purchase,
    pin: "999999",
    expected: 29480,
  });
  expect((await res.json()).error).toContain("pincode");
});
test("checkout is atomic, isolated and cannot be double charged", async ({
  request: r,
  playwright,
  baseURL,
}) => {
  const other = await playwright.request.newContext({ baseURL });
  try {
    await signup(r);
    await signup(other);
    await api(r, "cart", { variant: 3, delta: 1 });
    expect(
      (await api(r, "checkout", { ...purchase, expected: 1 })).status(),
    ).toBe(409);
    const two = await Promise.all([
      api(r, "checkout", { ...purchase, service: true, expected: 27389 }),
      api(r, "checkout", { ...purchase, service: true, expected: 27389 }),
    ]);
    expect(two.map((a) => a.status()).sort()).toEqual([200, 400]);
    const { order } = await two.find((a) => a.ok())!.json();
    expect(await (await r.get("/orders/" + order)).text()).toContain(
      "123 Example Lane",
    );
    expect(await (await other.get("/orders/" + order)).text()).not.toContain(
      "123 Example Lane",
    );
    expect(
      (
        await api(other, "review", { id: 1, body: "Nice ride", rating: 5 })
      ).status(),
    ).toBe(403);
    expect(
      (await api(r, "review", { id: 1, body: "Nice ride", rating: 5 })).ok(),
    ).toBeTruthy();
    await admin(other);
    const snapshot = await (await other.get("/api/ride-signals")).json();
    expect(
      snapshot.variants.find((v: { id: number }) => v.id === 3),
    ).toMatchObject({ stock: 3, sold: 1 });
    expect(
      snapshot.variants.find((v: { id: number }) => v.id === 2).stock,
    ).toBe(3);
    const csv = await (await other.get("/api/stratiq")).text();
    expect(csv).toContain("Date,Source,Leads,Conversion Rate,Revenue");
    expect(csv).toContain("27389");
    expect(csv + JSON.stringify(snapshot)).not.toMatch(
      /Example Lane|@example|560001/,
    );
    if (process.env.PP_FIXTURES) {
      const fs = await import("node:fs");
      fs.writeFileSync(
        process.env.PP_FIXTURES + "/signals.json",
        JSON.stringify(snapshot),
      );
      fs.writeFileSync(process.env.PP_FIXTURES + "/metrics.csv", csv);
    }
  } finally {
    await other.dispose();
  }
});
test("admin adds, edits and lists a cycle and manages delivery", async ({
  request: r,
}) => {
  await admin(r);
  const p = {
    name: "Demo Racer",
    category: "Road",
    price: 18001,
    gears: 16,
    description: "An extra bike",
    photo: 9651657,
    variants: [{ size: "M", stock: 5 }],
  };
  expect((await api(r, "product", p)).ok()).toBeTruthy();
  expect(await (await r.get("/shop")).text()).toContain("Demo Racer");
  expect(
    (await api(r, "product", { ...p, id: 36, name: "Demo Racer II" })).ok(),
  ).toBeTruthy();
  expect(await (await r.get("/product/36")).text()).toContain("Demo Racer II");
  expect((await api(r, "pin", { pin: "555555" })).ok()).toBeTruthy();
  expect(await (await r.get("/product/36")).text()).toContain("555555");
  expect(
    (await api(r, "pin", { pin: "555555", remove: true })).ok(),
  ).toBeTruthy();
});
