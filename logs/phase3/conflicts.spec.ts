import { test, expect, APIRequestContext } from "@playwright/test";
async function login(r: APIRequestContext) {
  const result = await r.post("/api/store", {
    data: {
      action: "login",
      email: "admin@pedalpoint.test",
      password: process.env.PP_TEST_PASS,
    },
  });
  expect(result.status()).toBe(200);
}
const p = {
  action: "product",
  id: 3,
  name: "Metro Shift",
  category: "Hybrid",
  price: 15490,
  gears: 7,
  photo: 12280592,
  description: "Fresh details",
};
const edit = (r: APIRequestContext, stockChanges: object[], details = {}) =>
  r.post("/api/store", { data: { ...p, ...details, stockChanges } });
async function quantities(r: APIRequestContext) {
  const { variants } = await (await r.get("/api/ride-signals")).json();
  return variants
    .filter((v: { name: string }) => v.name === p.name)
    .map((v: { stock: number }) => v.stock);
}
test("same-size conflict rolls back metadata and all other sizes, then fresh adjustment succeeds", async ({
  request: r,
}) => {
  await login(r);
  const m = { size: "M", stock: 6, version: 0 };
  expect((await edit(r, [m])).status()).toBe(200);
  const stale = await edit(
    r,
    [
      { size: "S", stock: 10, version: 0 },
      { ...m, stock: 8 },
    ],
    { name: "Should roll back" },
  );
  expect(stale.status()).toBe(409);
  expect((await stale.json()).error).toContain("Nothing saved");
  expect(await quantities(r)).toEqual([2, 3, 6, 5, 6]);
  expect((await edit(r, [{ ...m, stock: 4, version: 1 }])).status()).toBe(200);
  expect((await edit(r, [m])).status()).toBe(409);
  expect((await edit(r, [{ size: "S", stock: 11, version: 0 }])).status()).toBe(
    200,
  );
  expect(await quantities(r)).toEqual([2, 11, 4, 5, 6]);
});
test("simultaneous admin saves from one version permit one writer", async ({
  request: r,
  playwright,
  baseURL,
}) => {
  const other = await playwright.request.newContext({ baseURL });
  try {
    await login(r);
    await login(other);
    const writes = await Promise.all(
      [r, other].map((client, i) =>
        edit(client, [{ size: "L", stock: 20 + i, version: 0 }]),
      ),
    );
    expect(writes.map((w) => w.status()).sort()).toEqual([200, 409]);
    expect((await quantities(r))[3]).toBe(20 + writes.findIndex((w) => w.ok()));
  } finally {
    await other.dispose();
  }
});
test("reject missing version and duplicate or unknown sizes", async ({
  request: r,
}) => {
  await login(r);
  const xs = { size: "XS", version: 0, stock: 5 };
  expect((await edit(r, [{ size: "XS", stock: 5 }])).status()).toBe(400);
  expect((await edit(r, [xs, xs])).status()).toBe(400);
  expect((await edit(r, [{ ...xs, size: "absent" }])).status()).toBe(409);
  expect((await quantities(r))[0]).toBe(2);
});
test("direct frame link overrides conflicting variant, including a size not offered", async ({
  request: r,
}) => {
  const read = async (q: string) =>
    (await (await r.get("/product/4?" + q)).text()).replace(/<!--.*?-->/g, "");
  const missing = await read("frame=M&variant=16");
  expect(missing).toContain("Suggested frame: M · Not offered on this bike");
  expect(missing).not.toMatch(/aria-pressed="true"[^>]*>K[12]<\/button>/);
  expect(missing).toContain("Choose an available size");
  expect(await read("frame=K2&variant=16")).toMatch(
    /aria-pressed="true"[^>]*>K2<\/button>/,
  );
  expect(await read("variant=16")).toMatch(
    /aria-pressed="true"[^>]*>K1<\/button>/,
  );
});
