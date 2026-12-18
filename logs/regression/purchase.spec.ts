import { test, expect, APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { products } from "../../lib/seed";
import { categories } from "../../lib/types";

type Inventory = {
  name: string;
  size: string;
  stock: number;
  sold: number;
  id: number;
};
const post = (r: APIRequestContext, action: string, body: object = {}) =>
  r.post("/api/store", { data: { action, ...body } });
async function inventory(
  r: APIRequestContext,
  name: string,
): Promise<Inventory[]> {
  const res = await r.get("/api/ride-signals");
  expect(res.status()).toBe(200);
  return (await res.json()).variants.filter((v: Inventory) => v.name === name);
}
const textOnly = (s: string) =>
  s.replace(/<script[^>]*>.*?<\/script>/gs, "").replace(/<!--.*?-->/g, "");
async function purchase(
  admin: APIRequestContext,
  buyer: APIRequestContext,
  id: number,
  all: boolean,
) {
  const [name, kind, price, gears, photo, description] = products[id - 1];
  expect(
    (
      await post(admin, "login", {
        email: "admin@pedalpoint.test",
        password: process.env.PP_TEST_PASS,
      })
    ).status(),
  ).toBe(200);
  const rows = await inventory(admin, name);
  const m = rows.find((v) => v.size === "M")!;
  expect(m.stock).toBe(4);
  const qty = all ? m.stock : 1;
  const account = {
    name: "Test rider",
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  expect((await post(buyer, "signup", account)).status()).toBe(200);
  expect(
    (await post(buyer, "cart", { variant: m.id, delta: qty })).status(),
  ).toBe(200);
  expect((await post(buyer, "logout")).status()).toBe(200);
  expect((await post(buyer, "login", account)).status()).toBe(200);
  const cart = async () => textOnly(await (await buyer.get("/cart")).text());
  expect(await cart()).toContain(name + " · M");
  expect(textOnly(await (await admin.get("/cart")).text())).not.toContain(
    name + " · M",
  );
  const result = await post(buyer, "checkout", {
    address: "Local fixture street, Bengaluru",
    pin: "560001",
    service: false,
    expected: price * qty,
  });
  expect(result.status()).toBe(200);
  expect((await result.json()).order).toBeGreaterThan(0);
  expect(await cart()).not.toContain(name + " · M");
  const expected = rows.map((v) => ({
    size: v.size,
    stock: v.stock - (v.id === m.id ? qty : 0),
    sold: v.sold + (v.id === m.id ? qty : 0),
  }));
  const checkStock = async () =>
    expect(
      (await inventory(admin, name)).map(({ size, stock, sold }) => ({
        size,
        stock,
        sold,
      })),
    ).toEqual(expected);
  await checkStock();
  return {
    rows,
    checkStock,
    details: {
      id,
      name,
      category: categories[kind],
      gears,
      photo,
      description,
      price,
    },
  };
}

test("DEF-01: stale full form after a partial sale cannot restore even one unit", async ({
  request,
  playwright,
  baseURL,
}) => {
  const buyer = await playwright.request.newContext({ baseURL });
  try {
    const { rows, details, checkStock } = await purchase(
      request,
      buyer,
      5,
      false,
    );
    const res = await post(request, "product", {
      ...details,
      description: "Stale product copy",
      variants: rows.map(({ size, stock }) => ({ size, stock })),
    });
    expect.soft(res.status()).toBe(409);
    await checkStock();
    const page = async () =>
      textOnly(await (await request.get("/product/5")).text());
    expect(await page()).not.toContain("Stale product copy");
    expect(
      (
        await post(request, "product", {
          ...details,
          description: "Fresh product copy",
        })
      ).status(),
    ).toBe(200);
    expect(await page()).toContain("Fresh product copy");
    await checkStock();
  } finally {
    await buyer.dispose();
  }
});

test("DEF-02: depleting M invalidates a Finder link even with a conflicting available variant", async ({
  request,
  playwright,
  baseURL,
}) => {
  const buyer = await playwright.request.newContext({ baseURL });
  try {
    const { rows, checkStock } = await purchase(request, buyer, 6, true);
    const xs = rows.find((v) => v.size === "XS")!;
    const read = async (query: string) =>
      textOnly(await (await buyer.get("/product/6?" + query)).text());
    const html = await read("frame=M&variant=" + xs.id);
    expect(html).toContain("Suggested frame: M · Sold out");
    const sizes = html.split('class="row sizeChoice"')[1].split("</div>")[0];
    expect.soft(sizes).not.toContain('aria-pressed="true"');
    expect(sizes).toMatch(/<button[^>]*disabled[^>]*>M<\/button>/);
    const action = html
      .split('class="row sizeChoice"')[1]
      .split("</div>")[1]
      .split("</button>")[0];
    expect(action).toMatch(/<button[^>]*disabled/);
    expect(action).toContain("Choose a size");
    const deliberate = await read("variant=" + xs.id);
    expect(deliberate).toMatch(/aria-pressed="true"[^>]*>XS<\/button>/);
    expect(deliberate).toContain("Add to cart");
    await checkStock();
  } finally {
    await buyer.dispose();
  }
});
