import { test, expect, APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fit } from "../../lib/types";
import { sizes } from "../../lib/seed";

const call = (r: APIRequestContext, action: string, data: object = {}) =>
  r.post("/api/store", { data: { action, ...data } });
async function ok(r: APIRequestContext, action: string, data: object = {}) {
  const res = await call(r, action, data);
  expect(res.status()).toBe(200);
  return res.json();
}
async function shopper(r: APIRequestContext) {
  const account = {
    name: "Local rider",
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  await ok(r, "signup", account);
  return account;
}
async function admin(r: APIRequestContext) {
  await ok(r, "login", {
    email: "admin@pedalpoint.test",
    password: process.env.PP_TEST_PASS,
  });
}
async function stock(r: APIRequestContext) {
  return (await (await r.get("/api/ride-signals")).json()).variants;
}
type Row = {
  id: number;
  size: string;
  name: string;
  stock: number;
  sold: number;
};
const purchase = {
  pin: "560001",
  address: "Local test street, Bengaluru",
  service: false,
};
const bike = {
  category: "Road",
  price: 18000,
  gears: 10,
  photo: 9651657,
  description: "Local only fixture",
  variants: [{ size: "M", stock: 1 }],
};
test("frame edges and offline finder including no match", async ({
  request: r,
}) => {
  const ranges = sizes.map(([low, high, size]) => ({
    low: Number(low),
    high: Number(high),
    size: String(size),
  }));
  const cases: [number, string | undefined][] = [
    [89, undefined],
    [90, "K1"],
    [114, "K1"],
    [115, "K2"],
    [144, "K2"],
    [145, "XS"],
    [154, "XS"],
    [155, "S"],
    [164, "S"],
    [165, "M"],
    [170, "M"],
    [174, "M"],
    [175, "L"],
    [184, "L"],
    [185, "XL"],
    [205, "XL"],
    [206, undefined],
  ];
  for (const [cm, size] of cases) {
    expect(fit(ranges, cm)).toBe(size);
    const data = { cm, budget: 100000, use: cm < 145 ? "Kids" : "Hybrid" };
    if (!size) expect((await call(r, "recommend", data)).status()).toBe(400);
    else {
      const result = await ok(r, "recommend", data);
      expect(result.ai).toBe(false);
      expect(result.matches).toHaveLength(2);
      for (const m of result.matches)
        expect(m.reason).toContain("Available in " + size + ".");
    }
  }
  expect(await ok(r, "recommend", { cm: 170, budget: 5, use: "Road" })).toEqual(
    { matches: [], ai: false },
  );
});
test("exact helmet M survives login, mixed cart blocked, gear alone ships", async ({
  request: r,
}) => {
  await admin(r);
  const helmets = (await stock(r)).filter((v: Row) => v.name === "Aero Shell");
  const m = helmets.find((v: Row) => v.size === "M");
  await ok(r, "logout");
  const user = await shopper(r);
  await ok(r, "cart", { variant: m.id, delta: 1 });
  await ok(r, "logout");
  await ok(r, "login", user);
  const html = await (await r.get("/cart")).text();
  expect(
    html.replace(/<script[^>]*>.*?<\/script>/gs, "").replace(/<!--.*?-->/g, ""),
  ).toContain("Aero Shell · M");
  await ok(r, "cart", { variant: 3, delta: 1 });
  const blocked = await call(r, "checkout", {
    ...purchase,
    pin: "999999",
    expected: 29480,
  });
  expect(blocked.status()).toBe(400);
  expect((await blocked.json()).error).toContain("pincode");
  await ok(r, "cart", { variant: 3, delta: -1 });
  await ok(r, "checkout", { ...purchase, pin: "999999", expected: 2490 });
  await admin(r);
  const after = await stock(r);
  for (const h of helmets)
    expect(after.find((v: Row) => v.id === h.id).stock).toBe(
      h.stock - Number(h.id === m.id),
    );
});
test("two accounts compete for the last unit", async ({
  request: r,
  playwright,
  baseURL,
}) => {
  await admin(r);
  const name = "Local last unit";
  await ok(r, "product", { ...bike, name });
  const row = (await stock(r)).find((v: Row) => v.name === name);
  const buyers = await Promise.all(
    [1, 2].map(() => playwright.request.newContext({ baseURL })),
  );
  try {
    for (const b of buyers) {
      await shopper(b);
      await ok(b, "cart", { variant: row.id, delta: 1 });
    }
    const results = await Promise.all(
      buyers.map((b) =>
        call(b, "checkout", { ...purchase, expected: bike.price }),
      ),
    );
    expect(results.map((x) => x.status()).sort()).toEqual([200, 409]);
    expect((await stock(r)).find((v: Row) => v.id === row.id)).toMatchObject({
      stock: 0,
      sold: 1,
    });
  } finally {
    await Promise.all(buyers.map((b) => b.dispose()));
  }
});
test("unavailable M from finder must not select another frame on server render", async ({
  request: r,
}) => {
  await admin(r);
  await ok(r, "product", {
    ...bike,
    id: 1,
    name: "Local size test",
    price: 26990,
    variants: undefined,
    stockChanges: [{ size: "M", stock: 0, version: 0 }],
  });
  const html = (await (await r.get("/product/1?frame=M")).text()).replace(
    /<!--.*?-->/g,
    "",
  );
  expect(html).toContain("Suggested frame: M");
  expect(
    html.match(/aria-pressed="true"[^>]*>(XS|S|L|XL)<\/button>/g),
  ).toBeNull();
  expect(
    /<button[^>]*disabled[^>]*>[^<]*(?:<svg.*?<\/svg>)?\s*Choose a size/.test(
      html,
    ),
  ).toBeTruthy();
});
test("stale description edit must preserve the completed sale", async ({
  request: r,
  playwright,
  baseURL,
}) => {
  await admin(r);
  const original = {
    ...bike,
    id: 2,
    category: "Mountain",
    name: "Local inventory test",
    price: 26990,
    variants: [{ size: "M", stock: 1 }],
  };
  await ok(r, "product", {
    ...original,
    variants: undefined,
    stockChanges: [{ size: "M", stock: 1, version: 0 }],
  });
  const b = await playwright.request.newContext({ baseURL });
  try {
    await shopper(b);
    await ok(b, "cart", { variant: 8, delta: 1 });
    await ok(b, "checkout", { ...purchase, expected: 26990 });
    const read = async () =>
      (await stock(r)).find((v: Row) => v.id === 8).stock;
    expect(await read()).toBe(0);
    const res = await call(r, "product", {
      ...original,
      description: "Updated description only",
    });
    expect(res.status()).toBe(409);
    const metadata = {
      ...original,
      variants: undefined,
      description: "Updated description only",
    };
    await ok(r, "product", metadata);
    expect(await (await r.get("/product/2")).text()).toContain(
      metadata.description,
    );
    const stale = await call(r, "product", {
      ...metadata,
      stockChanges: [{ size: "M", stock: 8, version: 1 }],
    });
    expect(stale.status()).toBe(409);
    expect((await stale.json()).error).toContain("Stock changed for size M");
    expect(await read()).toBe(0);
  } finally {
    await b.dispose();
  }
});

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
test("typed 170 cm must clear an existing XS selection when M is sold out", () => {
  // Isolate the actual inline JS handler. This checks the state transition only.
  const source = readFileSync(
    resolve(__dirname, "../../app/Store.tsx"),
    "utf8",
  );
  const handler =
    source
      .split('aria-label="Height in cm"')
      .at(-1)!
      .split("onChange={")[1]
      .split("}}")[0] + "}";
  expect(handler).toContain("height(e.target.value)");
  let chosen: number | null = 1;
  const change = new Function(
    "p",
    "fit",
    "d",
    "height",
    "select",
    "return " + handler,
  )(
    {
      variants: [
        { id: 1, size: "XS", stock: 2 },
        { id: 3, size: "M", stock: 0 },
      ],
    },
    fit,
    {
      fits: sizes.map(([low, high, size]) => ({
        low: Number(low),
        high: Number(high),
        size: String(size),
      })),
    },
    () => {},
    (id: number | null) => {
      chosen = id;
    },
  );
  change({ target: { value: "170" } });
  expect(chosen).toBeNull();
});

import { products, options } from "../../lib/seed";
import { categories, bikes } from "../../lib/types";
test("starter data has required bike attributes, gear and sizes", () => {
  const cycles = products.filter((p) => bikes.includes(categories[p[1]]));
  expect(cycles.length).toBe(20);
  expect(products.length - cycles.length).toBe(15);
  expect(new Set(cycles.map((p) => categories[p[1]]))).toEqual(new Set(bikes));
  for (const [name, kind, , gears] of cycles) {
    expect(gears).toBeGreaterThan(0);
    expect(options(categories[kind], name).length).toBeGreaterThan(1);
  }
  expect(products.flatMap((p) => options(categories[p[1]], p[0]))).toHaveLength(
    116,
  );
});
